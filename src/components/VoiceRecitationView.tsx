import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Ayah, Surah } from '../services/quranApi';
import { Mic, MicOff, Volume2, Pause, HelpCircle, RotateCcw, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { arabicWordSimilarity, normalizeArabicText, toArabicDigits } from '../utils/arabicNormalize';

interface VoiceRecitationViewProps {
  surah: Surah;
  initialAyahNumber?: number;
  playbackRate: number;
  onRecordResult: (ayah: Ayah, outcome: 'correct' | 'incorrect') => void;
}

const VoiceRecitationView: React.FC<VoiceRecitationViewProps> = ({
  surah,
  initialAyahNumber = 1,
  playbackRate,
  onRecordResult,
}) => {
  const [ayahIndex, setAyahIndex] = useState(() => {
    const idx = surah.ayahs.findIndex((a) => a.number === initialAyahNumber);
    return idx >= 0 ? idx : 0;
  });
  const [matchedCount, setMatchedCount] = useState(0);
  const [hintCount, setHintCount] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [statusMessage, setStatusMessage] = useState('اضغط على الميكروفون وابدأ بتلاوة الآية غيباً');
  const [isPlayingRefAudio, setIsPlayingRefAudio] = useState(false);

  const recognitionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const matchedCountRef = useRef(0);

  const currentAyah = surah.ayahs[ayahIndex];
  const SpeechRecognitionAPI =
    typeof window !== 'undefined'
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;

  useEffect(() => {
    setAyahIndex(0);
    setMatchedCount(0);
    matchedCountRef.current = 0;
    setHintCount(0);
    setTranscript('');
  }, [surah.number]);

  useEffect(() => {
    matchedCountRef.current = matchedCount;
  }, [matchedCount]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop error
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => {
      stopListening();
      if (audioRef.current) audioRef.current.pause();
    };
  }, [stopListening]);

  const resetAyah = useCallback(
    (newIndex: number) => {
      stopListening();
      setAyahIndex(newIndex);
      setMatchedCount(0);
      matchedCountRef.current = 0;
      setHintCount(0);
      setTranscript('');
      setStatusMessage('اضغط على الميكروفون وابدأ بتلاوة الآية غيباً');
    },
    [stopListening]
  );

  const startListening = () => {
    if (!SpeechRecognitionAPI || !currentAyah) return;
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlayingRefAudio(false);
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.lang = 'ar-SA';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => {
      setIsListening(true);
      setStatusMessage('جاري الاستماع لتلاوتك...');
    };

    recognition.onresult = (event: any) => {
      let fullText = '';
      for (let i = 0; i < event.results.length; i++) {
        fullText += ' ' + event.results[i][0].transcript;
      }
      const trimmed = fullText.trim();
      setTranscript(trimmed);

      const spokenTokens = normalizeArabicText(trimmed).split(' ').filter(Boolean);
      const targetWords = currentAyah.words;
      let cursor = matchedCountRef.current;

      // Greedily advance cursor whenever spoken tokens match upcoming target words
      for (const token of spokenTokens) {
        if (cursor >= targetWords.length) break;
        const simCurrent = arabicWordSimilarity(token, targetWords[cursor].arabic);
        if (simCurrent >= 0.62) {
          cursor += 1;
        } else if (cursor + 1 < targetWords.length && arabicWordSimilarity(token, targetWords[cursor + 1].arabic) >= 0.72) {
          cursor += 2;
        }
      }

      if (cursor > matchedCountRef.current) {
        matchedCountRef.current = cursor;
        setMatchedCount(cursor);

        if (cursor >= targetWords.length) {
          setStatusMessage('ما شاء الله! أتممت تلاوة الآية بنجاح.');
          stopListening();
          onRecordResult(currentAyah, hintCount > 1 ? 'incorrect' : 'correct');
        }
      }
    };

    recognition.onerror = (event: any) => {
      if (event.error === 'not-allowed') {
        setStatusMessage('يرجى السماح بالوصول إلى الميكروفون من إعدادات المتصفح.');
      } else if (event.error !== 'no-speech') {
        setStatusMessage('تعذّر التقاط الصوت بوضوح، حاول مرة أخرى في مكان هادئ.');
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const revealNextWordHint = () => {
    if (!currentAyah) return;
    if (matchedCount < currentAyah.words.length) {
      const next = matchedCount + 1;
      setMatchedCount(next);
      matchedCountRef.current = next;
      setHintCount((h) => h + 1);
      if (next >= currentAyah.words.length) {
        setStatusMessage('تم كشف كامل الآية — يمكنك إعادة التسميع الآن.');
      }
    }
  };

  const toggleReferenceAudio = () => {
    if (!currentAyah?.audioUrl) return;
    stopListening();
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => setIsPlayingRefAudio(false);
    }
    const audio = audioRef.current;
    if (isPlayingRefAudio && audio.src === currentAyah.audioUrl) {
      audio.pause();
      setIsPlayingRefAudio(false);
      return;
    }
    audio.src = currentAyah.audioUrl;
    audio.playbackRate = playbackRate;
    audio.play().then(() => setIsPlayingRefAudio(true)).catch(() => setIsPlayingRefAudio(false));
  };

  if (!currentAyah) return null;

  const isCompleted = matchedCount >= currentAyah.words.length;
  const progressPercent = Math.round((matchedCount / Math.max(1, currentAyah.words.length)) * 100);

  return (
    <div className="w-full h-full flex flex-col justify-between gap-4 py-2 overflow-hidden">
      {/* Header Metadata */}
      <div className="flex items-center justify-between text-xs shrink-0" style={{ color: 'var(--app-text-muted)' }}>
        <span>سورة {surah.name} · آية {toArabicDigits(currentAyah.number)} من {toArabicDigits(surah.ayahs.length)}</span>
        <span className="tabular-nums">التقدم: {toArabicDigits(progressPercent)}٪</span>
      </div>

      {/* Main Recitation Card */}
      <div
        className="flex-1 overflow-y-auto rounded-[18px] p-5 md:p-7 border shadow-md flex flex-col justify-between gap-5"
        style={{
          backgroundColor: 'var(--app-card)',
          borderColor: isCompleted ? 'var(--app-success)' : 'var(--app-border)',
          color: 'var(--app-card-text)',
        }}
      >
        {/* Progressive Ayah Words */}
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-3 font-quran text-2xl md:text-4xl leading-[2.3]" dir="rtl">
            {currentAyah.words.map((w, idx) => {
              const isMatched = idx < matchedCount;
              const isCurrentTarget = idx === matchedCount && isListening;
              return (
                <span
                  key={w.id}
                  className="px-2 py-0.5 rounded-lg transition-all duration-300"
                  style={{
                    color: isMatched ? 'var(--app-success)' : 'var(--app-card-text)',
                    backgroundColor: isCurrentTarget
                      ? 'rgba(200, 162, 106, 0.22)'
                      : isMatched
                        ? 'rgba(46, 139, 87, 0.08)'
                        : 'rgba(130, 120, 95, 0.1)',
                    filter: isMatched ? 'none' : 'blur(8px)',
                    opacity: isMatched ? 1 : 0.22,
                    userSelect: isMatched ? 'auto' : 'none',
                  }}
                >
                  {w.arabic}
                </span>
              );
            })}
            <span className="text-xl mx-1 opacity-70" style={{ color: 'var(--app-accent-strong)' }}>
              ﴿{toArabicDigits(currentAyah.number)}﴾
            </span>
          </div>

          {/* Live status & recognized transcript */}
          <div className="space-y-1.5 max-w-lg">
            <p className="text-sm font-medium" style={{ color: isCompleted ? 'var(--app-success)' : 'var(--app-card-muted)' }}>
              {statusMessage}
            </p>
            {transcript && (
              <p className="text-xs leading-relaxed opacity-75 font-amiri" style={{ color: 'var(--app-card-muted)' }}>
                ما تم سماعه: «{transcript}»
              </p>
            )}
            {!SpeechRecognitionAPI && (
              <p className="text-xs px-3 py-2 rounded-lg border mt-2" style={{ borderColor: 'var(--app-warning)', color: 'var(--app-warning)' }}>
                المتصفح الحالي لا يدعم التعرف الصوتي المباشر (Web Speech API). يمكنك استخدام متصفح Chrome أو Edge، أو استخدام زر «تلميح» و«استماع» للتدرب.
              </p>
            )}
          </div>
        </div>

        {/* Mic & Support Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-4 border-t" style={{ borderColor: 'var(--app-modal-border)' }}>
          <button
            type="button"
            onClick={toggleReferenceAudio}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium border cursor-pointer min-h-[44px]"
            style={{ borderColor: 'var(--app-modal-border)', color: 'var(--app-card-text)' }}
          >
            {isPlayingRefAudio ? <Pause size={16} /> : <Volume2 size={16} />}
            <span>استماع للمعلم</span>
          </button>

          <button
            type="button"
            disabled={!SpeechRecognitionAPI}
            onClick={isListening ? stopListening : startListening}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white shadow-sm transition-transform active:scale-95 cursor-pointer disabled:opacity-45 min-h-[48px]"
            style={{
              backgroundColor: isListening ? 'var(--app-danger)' : 'var(--app-button)',
            }}
          >
            {isListening ? <MicOff size={18} /> : <Mic size={18} />}
            <span>{isListening ? 'إيقاف الاستماع' : 'ابدأ التسميع الصوتي'}</span>
          </button>

          <button
            type="button"
            onClick={revealNextWordHint}
            disabled={isCompleted}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium border cursor-pointer disabled:opacity-40 min-h-[44px]"
            style={{ borderColor: 'var(--app-modal-border)', color: 'var(--app-card-text)' }}
          >
            <HelpCircle size={16} />
            <span>تلميح كلمة</span>
          </button>

          <button
            type="button"
            onClick={() => resetAyah(ayahIndex)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium border cursor-pointer min-h-[44px]"
            style={{ borderColor: 'var(--app-modal-border)', color: 'var(--app-card-muted)' }}
          >
            <RotateCcw size={15} />
            <span>إعادة</span>
          </button>
        </div>
      </div>

      {/* Ayah Navigation */}
      <div className="flex items-center justify-between shrink-0 pt-1">
        <button
          type="button"
          onClick={() => ayahIndex > 0 && resetAyah(ayahIndex - 1)}
          disabled={ayahIndex === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium border disabled:opacity-35 cursor-pointer min-h-[42px]"
          style={{
            backgroundColor: 'var(--app-surface)',
            borderColor: 'var(--app-border)',
            color: 'var(--app-text)',
          }}
        >
          <ChevronRight size={16} />
          <span>الآية السابقة</span>
        </button>

        {isCompleted && (
          <button
            type="button"
            onClick={() => {
              if (ayahIndex < surah.ayahs.length - 1) resetAyah(ayahIndex + 1);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer min-h-[42px]"
            style={{ backgroundColor: 'var(--app-success)' }}
          >
            <Check size={15} />
            <span>انتقل للآية التالية</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => ayahIndex < surah.ayahs.length - 1 && resetAyah(ayahIndex + 1)}
          disabled={ayahIndex >= surah.ayahs.length - 1}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium disabled:opacity-35 cursor-pointer min-h-[42px]"
          style={{
            backgroundColor: 'var(--app-button)',
            color: 'var(--app-button-text)',
          }}
        >
          <span>الآية التالية</span>
          <ChevronLeft size={16} />
        </button>
      </div>
    </div>
  );
};

export default VoiceRecitationView;
