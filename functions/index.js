const functions = require("firebase-functions");
const admin = require("firebase-admin");
const speakeasy = require("speakeasy");
const qrcode = require("qrcode");

admin.initializeApp();

const db = admin.firestore();

/**
 * 1. onUserCreate
 * Trigger: Auth User Created
 * Goal: Create the user profile in Firestore and assign default 'farmer' role.
 */
exports.onUserCreate = functions.auth.user().onCreate(async (user) => {
  const { uid, email, phoneNumber, displayName } = user;

  // Default role is farmer.
  // We use Custom Claims to secure the backend.
  await admin.auth().setCustomUserClaims(uid, { role: "farmer" });

  const userDoc = {
    uid,
    email: email || "",
    phone: phoneNumber || "",
    name: displayName || "New User",
    role: "farmer",
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    profilePicture: user.photoURL || null,
  };

  await db.collection("users").doc(uid).set(userDoc);
});

/**
 * 2. assignRoleProvider (Admin Only)
 * Trigger: HTTPS Callable
 * Goal: Manually promote a user to 'provider' role.
 * NOTE: In production, you should secure this to only be callable by a super-admin email.
 */
exports.assignRoleProvider = functions.https.onCall(async (data, context) => {
  // SECURITY: Replace with your actual admin email
  const ADMIN_EMAIL = "admin@aerospray.com"; 
  
  if (!context.auth || context.auth.token.email !== ADMIN_EMAIL) {
    throw new functions.https.HttpsError(
      "permission-denied",
      "Only the super-admin can assign provider roles."
    );
  }

  const { targetEmail } = data;
  
  try {
    const user = await admin.auth().getUserByEmail(targetEmail);
    
    // Set custom claim
    await admin.auth().setCustomUserClaims(user.uid, { 
        role: "provider",
        providerType: "single-owner" 
    });

    // Update Firestore
    await db.collection("users").doc(user.uid).update({
      role: "provider",
      isVerified: true, // Providers manually approved are verified
      totpEnrolled: false // Forces them to setup MFA on next login
    });

    return { message: `User ${targetEmail} is now a Provider.` };
  } catch (error) {
    throw new functions.https.HttpsError("not-found", "User not found or error updating role.");
  }
});

/**
 * 3. enrollTOTP (Provider Only)
 * Trigger: HTTPS Callable
 * Goal: Generate a Secret and QR Code for MFA setup.
 */
exports.enrollTOTP = functions.https.onCall(async (data, context) => {
  // 1. Verify the user is a provider
  if (!context.auth || context.auth.token.role !== "provider") {
    throw new functions.https.HttpsError(
      "permission-denied",
      "Only providers can enroll in MFA."
    );
  }

  const uid = context.auth.uid;
  const email = context.auth.token.email;

  // 2. Generate a secret
  const secret = speakeasy.generateSecret({
    length: 20,
    name: `AeroSpray (${email})`,
    issuer: "AeroSpray"
  });

  // 3. Save the secret TEMPORARILY or marked as pending. 
  // Ideally, encrypt this in the database. Storing plain text for zero-budget simplicity here.
  // We DO NOT set 'totpEnrolled: true' yet. They must verify first.
  await db.collection("users").doc(uid).update({
    totpSecret: secret.base32, // Save base32 for verification
    totpEnrolled: false
  });

  // 4. Generate QR Code Data URL
  const qrCodeDataURL = await qrcode.toDataURL(secret.otpauth_url);

  return { 
    qrCode: qrCodeDataURL,
    manualCode: secret.base32 
  };
});

/**
 * 4. verifyAndEnableTOTP (Provider Only)
 * Trigger: HTTPS Callable
 * Goal: Verify the code the user entered and finalize enrollment.
 */
exports.verifyAndEnableTOTP = functions.https.onCall(async (data, context) => {
  if (!context.auth || context.auth.token.role !== "provider") {
    throw new functions.https.HttpsError("permission-denied", "Restricted access.");
  }

  const { token } = data; // The 6-digit code from the user
  const uid = context.auth.uid;

  // 1. Get the stored secret
  const userDoc = await db.collection("users").doc(uid).get();
  const secret = userDoc.data().totpSecret;

  if (!secret) {
    throw new functions.https.HttpsError("failed-precondition", "No MFA setup initiated.");
  }

  // 2. Verify
  const verified = speakeasy.totp.verify({
    secret: secret,
    encoding: "base32",
    token: token,
    window: 1 // Allow 30sec slack
  });

  if (verified) {
    // 3. Enable MFA on success
    await db.collection("users").doc(uid).update({
      totpEnrolled: true
    });
    return { success: true };
  } else {
    throw new functions.https.HttpsError("invalid-argument", "Invalid MFA code.");
  }
});

/**
 * 5. validateMFA (Provider Login)
 * Trigger: HTTPS Callable
 * Goal: Called on every login to check the code before returning secure data.
 */
exports.validateMFA = functions.https.onCall(async (data, context) => {
    if (!context.auth) return { success: false };
    
    const { token } = data;
    const uid = context.auth.uid;
    
    const userDoc = await db.collection("users").doc(uid).get();
    const userData = userDoc.data();

    // If not a provider or not enrolled, standard auth is fine (or block them depending on policy)
    if (userData.role !== 'provider') return { success: true };
    if (!userData.totpEnrolled) return { success: false, requireSetup: true };

    const verified = speakeasy.totp.verify({
        secret: userData.totpSecret,
        encoding: "base32",
        token: token,
        window: 1
    });

    return { success: verified };
});