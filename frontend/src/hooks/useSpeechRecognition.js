import { useState, useCallback, useRef, useEffect } from 'react';

function getSpeechAPI() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export const useSpeechRecognition = (language = 'ru-RU') => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isSupported] = useState(() => !!getSpeechAPI());

  const recognitionRef = useRef(null);
  const languageRef = useRef(language);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const startListening = useCallback(() => {
    const API = getSpeechAPI();
    if (!API) {
      alert('Браузер не поддерживает распознавание речи. Используйте Chrome или Safari.');
      return;
    }

    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); }
      catch (err) { console.debug('[STT] abort on restart failed', err); }
    }

    setTranscript('');

    const recognition = new API();
    recognitionRef.current = recognition;

    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.lang = languageRef.current || 'ru-RU';

    let finalText = '';
    let interimText = '';

    recognition.onresult = (event) => {
      finalText = '';
      interimText = '';
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript;
        if (result.isFinal) finalText += text;
        else interimText += text;
      }
      setTranscript(finalText || interimText);
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed') {
        alert('Доступ к микрофону запрещён. Разрешите его в настройках браузера.');
      }
      setIsListening(false);
    };

    recognition.onend = () => setIsListening(false);
    recognition.onstart = () => setIsListening(true);

    try { recognition.start(); }
    catch (err) {
      console.error('[STT] start failed', err);
      setIsListening(false);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); }
      catch (err) { console.debug('[STT] stop failed', err); }
    }
    setIsListening(false);
  }, []);

  return { isListening, transcript, isSupported, startListening, stopListening };
};

export default useSpeechRecognition;
