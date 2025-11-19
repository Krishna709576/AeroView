
import React, { useEffect, useCallback, useRef } from 'react';
import { GoogleGenAI } from '@google/genai';
import { useAppData } from '../hooks/useAppData';
import { useLocalization } from '../i18n/LanguageProvider';
import { useVoiceAssistant, VoiceState } from '../hooks/useVoiceAssistant';
import { BookingStatus, PaymentMode as PaymentModeEnum, Role } from '../types';

let suggestionHasBeenFetched = false;

const speak = (text: string, lang: string, onError: () => void) => {
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    window.speechSynthesis.speak(utterance);
  } catch (e) {
    console.error("Speech synthesis failed:", e);
    onError();
  }
};

export const VoiceAssistant: React.FC = () => {
  const { 
    role, farmer, provider, bookings, addBooking, setVoiceState, openBookingModal, 
    activeDetailBooking, setActiveDetailBooking, updateBookingStatus, cancelBooking,
    setProviderDashboardView
  } = useAppData();
  const { t, language } = useLocalization();
  const confirmationAction = useRef<{ type: string; payload: any } | null>(null);
  
  const handleSpeakError = useCallback(() => {
    setVoiceState({ isListening: true, isAwake: false, error: 'speakError' });
  }, [setVoiceState]);

  const fetchSuggestion = useCallback(async () => {
    if (!farmer || !process.env.API_KEY) return;
    try {
      navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;
        const recentBookings = bookings
            .filter(b => b.farmerId === farmer.id)
            .slice(0, 5)
            .map(({ acres, bookingDate, status, review }) => ({ acres, bookingDate, status, review }));

        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const prompt = `You are an agricultural assistant for a farmer in India. Your goal is to provide a single, short, proactive, and helpful suggestion in plain text. Do not use Markdown.
        
        Context:
        - Farmer's approximate location: latitude ${latitude}, longitude ${longitude}.
        - Current date: ${new Date().toLocaleDateString('en-CA')}.
        - Recent booking history: ${JSON.stringify(recentBookings)}.

        Based on this context, suggest a relevant action. For example, is it time to spray a crop again based on a common 15-20 day cycle? Is there a seasonal pest concern for this time of year in this region of India (Andhra Pradesh/Telangana)? Is the weather suitable for spraying in the next few days?

        Respond with only one single, concise sentence. Example: "It has been 15 days since your last spray. Consider booking another service soon for optimal crop protection."`;
        
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction: "You are an agricultural assistant for a farmer in India. You provide short, proactive, and helpful suggestions. Respond in plain text, not Markdown or JSON."
            }
        });
        
        const text = response.text;
        if (text) {
          speak(text, language, () => handleSpeakError());
        }
      });
    } catch (e) {
      console.error("Error fetching suggestion from Gemini:", e);
    }
  }, [farmer, bookings, language, handleSpeakError]);

  useEffect(() => {
    if (role !== 'farmer' || suggestionHasBeenFetched || !farmer) {
      return;
    }
    
    suggestionHasBeenFetched = true;

    const suggestionTimeout = setTimeout(() => {
        fetchSuggestion();
    }, 5000);
    
    return () => {
      clearTimeout(suggestionTimeout);
    };
  }, [role, farmer, fetchSuggestion]);

  const handleStateChange = useCallback((state: VoiceState) => {
    setVoiceState(state);
  }, [setVoiceState]);
  
  const handleAwake = useCallback(() => {
    const user = role === 'farmer' ? farmer : provider;
    if (user) {
      const firstName = user.name.split(' ')[0];
      speak(t('voiceGreeting', { name: firstName }), language, handleSpeakError);
    }
  }, [role, farmer, provider, t, language, handleSpeakError]);
  
  const handleFarmerCommand = useCallback((transcript: string) => {
    // Direct booking command
    const bookMatch = transcript.match(/(?:book|new|spray).*?(\d+)\s*acre/);
    if (bookMatch && bookMatch[1]) {
      const acres = parseInt(bookMatch[1], 10);
      if (acres > 0) {
        addBooking(acres, PaymentModeEnum.Cash, new Date().toISOString().split('T')[0], null);
        speak(t('commandBookSuccess', { acres }), language, handleSpeakError);
        return;
      }
    }
    
    // Open booking modal
    if (transcript.includes('book') || transcript.includes('spray')) {
       speak(t('commandBook', { acres: 'new' }), language, handleSpeakError);
       openBookingModal();
       return;
    }
    
    // Check status
    if (transcript.includes('status')) {
       const latestBooking = bookings.filter(b => b.farmerId === farmer?.id).sort((a,b) => new Date(b.bookingDate).getTime() < new Date(a.bookingDate).getTime() ? 1 : -1)[0];
       if (latestBooking) {
         speak(t('commandStatus', { status: t(latestBooking.status) }), language, handleSpeakError);
       } else {
         speak(t('commandNoBookings'), language, handleSpeakError);
       }
       return;
    }

    // Show details
    if (transcript.includes('details') || transcript.includes('show')) {
       const latestBooking = bookings.filter(b => b.farmerId === farmer?.id).sort((a,b) => new Date(b.bookingDate).getTime() < new Date(a.bookingDate).getTime() ? 1 : -1)[0];
       if (latestBooking) {
         speak(t('commandDetails'), language, handleSpeakError);
         setActiveDetailBooking(latestBooking);
       } else {
         speak(t('commandNoBookings'), language, handleSpeakError);
       }
       return;
    }

    // Cancel booking
    if (transcript.includes('cancel')) {
        const latestPending = bookings.find(b => b.farmerId === farmer?.id && b.status === BookingStatus.Pending);
        if (latestPending) {
            confirmationAction.current = { type: 'cancel_booking', payload: { bookingId: latestPending.id }};
            speak(t('cancelBookingPrompt', { id: latestPending.id.slice(-4), acres: latestPending.acres }), language, handleSpeakError);
        } else {
            speak(t('noPendingBooking'), language, handleSpeakError);
        }
        return;
    }

    speak(t('commandUnrecognized'), language, handleSpeakError);
  }, [addBooking, bookings, farmer, openBookingModal, setActiveDetailBooking, speak, t, language, handleSpeakError]);

  const handleProviderCommand = useCallback((transcript: string) => {
      const job = activeDetailBooking;

      // Contextual commands (require a job to be open)
      if (transcript.includes('accept')) {
          if (!job) { speak(t('noJobOpen'), language, handleSpeakError); return; }
          if (job.status === BookingStatus.Pending) {
              updateBookingStatus(job.id, BookingStatus.Accepted);
              speak(t('jobAccepted'), language, handleSpeakError);
              setActiveDetailBooking(null);
          } else { speak(t('invalidAction'), language, handleSpeakError); }
          return;
      }

      if (transcript.includes('decline') || transcript.includes('reject')) {
          if (!job) { speak(t('noJobOpen'), language, handleSpeakError); return; }
          if (job.status === BookingStatus.Pending) {
              cancelBooking(job.id);
              speak(t('jobDeclined'), language, handleSpeakError);
              setActiveDetailBooking(null);
          } else { speak(t('invalidAction'), language, handleSpeakError); }
          return;
      }

      if (transcript.includes('travel') || transcript.includes('on my way')) {
          if (!job) { speak(t('noJobOpen'), language, handleSpeakError); return; }
          if (job.status === BookingStatus.Accepted) {
              updateBookingStatus(job.id, BookingStatus.EnRoute);
              speak(t('statusUpdated', { status: t('En-route') }), language, handleSpeakError);
              setActiveDetailBooking(null);
          } else { speak(t('invalidAction'), language, handleSpeakError); }
          return;
      }
      
      if (transcript.includes('start spray') || transcript.includes('arrived')) {
          if (!job) { speak(t('noJobOpen'), language, handleSpeakError); return; }
          if (job.status === BookingStatus.EnRoute) {
              updateBookingStatus(job.id, BookingStatus.InProgress);
              speak(t('statusUpdated', { status: t('In Progress') }), language, handleSpeakError);
              setActiveDetailBooking(null);
          } else { speak(t('invalidAction'), language, handleSpeakError); }
          return;
      }
      
      if (transcript.includes('complete') || transcript.includes('finish')) {
          if (!job) { speak(t('noJobOpen'), language, handleSpeakError); return; }
          if (job.status === BookingStatus.InProgress) {
              updateBookingStatus(job.id, BookingStatus.Completed);
              speak(t('statusUpdated', { status: t('Completed') }), language, handleSpeakError);
              setActiveDetailBooking(null);
          } else { speak(t('invalidAction'), language, handleSpeakError); }
          return;
      }

      // Navigation commands
      if (transcript.includes('calendar')) {
          setProviderDashboardView('calendar');
          speak(t('viewSwitched', { view: 'calendar'}), language, handleSpeakError);
          return;
      }
      if (transcript.includes('list')) {
          setProviderDashboardView('list');
          speak(t('viewSwitched', { view: 'list'}), language, handleSpeakError);
          return;
      }

      speak(t('commandUnrecognized'), language, handleSpeakError);
  }, [activeDetailBooking, t, language, handleSpeakError, updateBookingStatus, setActiveDetailBooking, cancelBooking, setProviderDashboardView]);

  const handleCommand = useCallback((transcript: string) => {
    const lowerTranscript = transcript.toLowerCase();

    // Handle confirmations first
    if (confirmationAction.current) {
        if (lowerTranscript.includes(t('yes').toLowerCase())) {
            const { type, payload } = confirmationAction.current;
            if (type === 'cancel_booking') {
                cancelBooking(payload.bookingId);
                speak(t('bookingCancelled'), language, handleSpeakError);
            }
            confirmationAction.current = null;
            return;
        }
        if (lowerTranscript.includes(t('no').toLowerCase())) {
            confirmationAction.current = null;
            speak(t('actionCancelled'), language, handleSpeakError);
            return;
        }
    }
    
    // Greetings
    if (lowerTranscript.includes('hello') || lowerTranscript.includes('namaskaram')) {
      const user = role === 'farmer' ? farmer : provider;
      if (user) {
        const firstName = user.name.split(' ')[0];
        speak(t('voiceGreeting', { name: firstName }), language, handleSpeakError);
      }
      return;
    }

    // Role-specific commands
    if (role === 'farmer') {
      handleFarmerCommand(lowerTranscript);
    } else {
      handleProviderCommand(lowerTranscript);
    }

  }, [role, farmer, provider, cancelBooking, t, language, handleSpeakError, handleFarmerCommand, handleProviderCommand]);

  useVoiceAssistant({
    onStateChange: handleStateChange,
    onCommand: handleCommand,
    onAwake: handleAwake,
    wakeWord: t('heyNextGen'),
  });

  return null;
};
