
import { useEffect, useRef, useCallback } from 'react';
import { useLocalization } from '../i18n/LanguageProvider';

interface SpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: (event: any) => void;
  onerror: (event: any) => void;
  onend: () => void;
}

export interface VoiceState {
  isListening: boolean;
  isAwake: boolean;
  error: string | null;
}

interface VoiceAssistantProps {
  onStateChange: (state: VoiceState) => void;
  onCommand: (command: string) => void;
  onAwake: () => void;
  wakeWord: string;
}

// @ts-ignore
const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;

export const useVoiceAssistant = ({ onStateChange, onCommand, onAwake, wakeWord }: VoiceAssistantProps) => {
  const { language } = useLocalization();
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const isMountedRef = useRef(true);
  const awakeTimeoutRef = useRef<number | null>(null);
  const voiceStateRef = useRef<VoiceState>({ isListening: false, isAwake: false, error: null });

  const setState = useCallback((newState: Partial<VoiceState>) => {
    voiceStateRef.current = { ...voiceStateRef.current, ...newState };
    onStateChange(voiceStateRef.current);
  }, [onStateChange]);

  const stopAwakeTimer = useCallback(() => {
    if (awakeTimeoutRef.current) {
      clearTimeout(awakeTimeoutRef.current);
      awakeTimeoutRef.current = null;
    }
  }, []);
  
  const startRecognition = useCallback(() => {
    if (recognitionRef.current) {
        try {
            recognitionRef.current.start();
        } catch (e) {
            // Ignore DOMException: Failed to execute 'start' on 'SpeechRecognition': recognition has already started.
        }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    if (!SpeechRecognitionAPI) {
      setState({ error: 'Speech recognition not supported in this browser.' });
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognitionRef.current = recognition;

    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language === 'te' ? 'te-IN' : 'en-US';

    recognition.onstart = () => {
        setState({ isListening: true, error: null });
    };

    recognition.onresult = (event: any) => {
      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }

      const lowerInterim = interimTranscript.toLowerCase();
      const lowerWakeWord = wakeWord.toLowerCase();

      // Wake word detection on interim results for responsiveness
      if (!voiceStateRef.current.isAwake && lowerInterim.includes(lowerWakeWord)) {
        setState({ isAwake: true });
        onAwake();
        stopAwakeTimer();
        awakeTimeoutRef.current = window.setTimeout(() => {
          setState({ isAwake: false });
        }, 5000); // 5 seconds to give a command
      }
      
      // Process final transcripts for commands or greetings
      if (finalTranscript.trim()) {
        const lowerFinal = finalTranscript.toLowerCase().trim();

        if (voiceStateRef.current.isAwake) {
            const wakeWordIndex = lowerFinal.lastIndexOf(lowerWakeWord);
            let commandText = lowerFinal;
            if (wakeWordIndex !== -1) {
                commandText = lowerFinal.substring(wakeWordIndex + wakeWord.length).trim();
            }
            
            if (commandText) {
                onCommand(commandText);
            }

            setState({ isAwake: false });
            stopAwakeTimer();
        } else {
          // If not awake, listen for standalone greetings.
          if (lowerFinal.includes('hello') || lowerFinal.includes('namaskaram')) {
            onCommand(lowerFinal);
          }
        }
      }
    };

    recognition.onerror = (event: any) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setState({ error: 'micError' });
        isMountedRef.current = false; // Stop trying to restart if permission is denied
      } else if (event.error === 'network') {
        setState({ error: 'networkError' });
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        console.error('Speech recognition error:', event.error);
      }
    };

    recognition.onend = () => {
      if (isMountedRef.current) {
        startRecognition(); // Automatically restart to keep it "always on"
      } else {
        setState({ isListening: false });
      }
    };

    startRecognition();

    return () => {
      isMountedRef.current = false;
      stopAwakeTimer();
      if (recognitionRef.current) {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    };
  }, [language, wakeWord, onCommand, onAwake, setState, startRecognition, stopAwakeTimer]);
};
