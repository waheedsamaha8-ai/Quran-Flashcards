import React, { useState, useMemo, useEffect } from 'react';
import { Ayah, Surah } from '../services/quranApi';
import { Check, X, RotateCcw, ArrowLeft, Link2, PenLine } from 'lucide-react';
import { toArabicDigits } from '../utils/arabicNormalize';

type QuizKind = 'fill-blank' | 'verse-link';

interface SmartQuizViewProps {
  surah: Surah;
  onRecordResult: (ayah: Ayah, outcome: 'correct' | 'incorrect') => void;
}

interface FillBlankQuestion {
  kind: 'fill-blank';
  ayah: Ayah;
  blankIndex: number;
  correctWord: string;
  options: string[];
}

interface VerseLinkQuestion {
  kind: 'verse-link';
  promptAyah: Ayah;
  correctNextAyah: Ayah;
  options: Ayah[];
}

type QuizQuestion = FillBlankQuestion | VerseLinkQuestion;

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const SmartQuizView: React.FC<SmartQuizViewProps> = ({ surah, onRecordResult }) => {
  const [quizKind, setQuizKind] = useState<QuizKind>('fill-blank');
  const [seed, setSeed] = useState(0);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | number | null>(null);
  const [score, setScore] = useState({ correct: 0, total: 0 });

  useEffect(() => {
    setQuestionIdx(0);
    setSelectedChoice(null);
    setScore({ correct: 0, total: 0 });
  }, [surah.number, quizKind, seed]);

  const questions: QuizQuestion[] = useMemo(() => {
    const ayahs = surah.ayahs;
    if (!ayahs.length) return [];

    if (quizKind === 'verse-link' && ayahs.length >= 3) {
      const candidateIndices = ayahs
        .slice(0, ayahs.length - 1)
        .map((_, idx) => idx);
      const picked = shuffleArray(candidateIndices).slice(0, Math.min(8, candidateIndices.length));

      return picked.map((idx) => {
        const promptAyah = ayahs[idx];
        const correctNextAyah = ayahs[idx + 1];
        const distractors = shuffleArray(
          ayahs.filter((a) => a.id !== promptAyah.id && a.id !== correctNextAyah.id)
        ).slice(0, 3);
        const options = shuffleArray([correctNextAyah, ...distractors]);
        return {
          kind: 'verse-link' as const,
          promptAyah,
          correctNextAyah,
          options,
        };
      });
    }

    // Fill-in-the-blank questions from Surah words
    const allWordPool = Array.from(
      new Set(
        ayahs
          .flatMap((a) => a.words.map((w) => w.arabic))
          .filter((w) => w && w.length >= 3)
      )
    );

    const eligibleAyahs = ayahs.filter((a) => a.words.length >= 3);
    const chosenAyahs = shuffleArray(eligibleAyahs).slice(0, Math.min(8, eligibleAyahs.length));

    return chosenAyahs.map((ayah) => {
      // Pick a meaningful word (skip very first word if possible)
      const validPositions = ayah.words
        .map((w, i) => ({ w, i }))
        .filter(({ w, i }) => i > 0 && w.arabic.length >= 3);
      const target =
        validPositions.length > 0
          ? validPositions[Math.floor(Math.random() * validPositions.length)]
          : { w: ayah.words[Math.min(1, ayah.words.length - 1)], i: Math.min(1, ayah.words.length - 1) };

      const distractors = shuffleArray(
        allWordPool.filter((w) => w !== target.w.arabic)
      ).slice(0, 3);

      return {
        kind: 'fill-blank' as const,
        ayah,
        blankIndex: target.i,
        correctWord: target.w.arabic,
        options: shuffleArray([target.w.arabic, ...distractors]),
      };
    });
  }, [surah, quizKind, seed]);

  const currentQuestion = questions[questionIdx];
  const isFinished = questions.length > 0 && questionIdx >= questions.length;

  const handleSelectOption = (choice: string | number) => {
    if (selectedChoice !== null || !currentQuestion) return;
    setSelectedChoice(choice);

    let isRight = false;
    let targetAyah: Ayah;
    if (currentQuestion.kind === 'fill-blank') {
      isRight = choice === currentQuestion.correctWord;
      targetAyah = currentQuestion.ayah;
    } else {
      isRight = choice === currentQuestion.correctNextAyah.id;
      targetAyah = currentQuestion.correctNextAyah;
    }

    setScore((prev) => ({
      correct: prev.correct + (isRight ? 1 : 0),
      total: prev.total + 1,
    }));
    onRecordResult(targetAyah, isRight ? 'correct' : 'incorrect');
  };

  const handleNext = () => {
    setSelectedChoice(null);
    setQuestionIdx((prev) => prev + 1);
  };

  const canDoVerseLink = surah.ayahs.length >= 3;

  return (
    <div className="w-full h-full flex flex-col justify-between gap-4 py-2 overflow-hidden">
      {/* Quiz Type Selector */}
      <div className="flex items-center justify-between gap-2 shrink-0 flex-wrap">
        <div
          className="inline-flex items-center p-1 rounded-xl border"
          style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
        >
          <button
            type="button"
            onClick={() => setQuizKind('fill-blank')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[36px] whitespace-nowrap"
            style={{
              backgroundColor: quizKind === 'fill-blank' ? 'var(--app-card)' : 'transparent',
              color: quizKind === 'fill-blank' ? 'var(--app-card-text)' : 'var(--app-text-muted)',
            }}
          >
            <PenLine size={14} />
            <span>أكمل الكلمة الناقصة</span>
          </button>
          <button
            type="button"
            disabled={!canDoVerseLink}
            onClick={() => setQuizKind('verse-link')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 min-h-[36px] whitespace-nowrap"
            style={{
              backgroundColor: quizKind === 'verse-link' ? 'var(--app-card)' : 'transparent',
              color: quizKind === 'verse-link' ? 'var(--app-card-text)' : 'var(--app-text-muted)',
            }}
          >
            <Link2 size={14} />
            <span>ربط الآيات المتتالية</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs tabular-nums" style={{ color: 'var(--app-text-muted)' }}>
          <span>النتيجة: {toArabicDigits(score.correct)} / {toArabicDigits(score.total)}</span>
          <span aria-hidden="true">·</span>
          <span>السؤال {toArabicDigits(Math.min(questionIdx + 1, questions.length))} من {toArabicDigits(questions.length)}</span>
        </div>
      </div>

      {/* Question Card */}
      <div
        className="flex-1 overflow-y-auto rounded-[18px] p-5 md:p-7 border shadow-md flex flex-col justify-between gap-6"
        style={{
          backgroundColor: 'var(--app-card)',
          borderColor: 'var(--app-border)',
          color: 'var(--app-card-text)',
        }}
      >
        {isFinished ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-8 gap-4">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center"
              style={{ backgroundColor: 'rgba(46, 139, 87, 0.14)', color: 'var(--app-success)' }}
            >
              <Check size={32} strokeWidth={2.5} />
            </div>
            <h3 className="font-amiri text-3xl font-bold">اكتمل الاختبار الذكي</h3>
            <p className="text-sm max-w-md" style={{ color: 'var(--app-card-muted)' }}>
              أجبت بشكل صحيح على <strong className="tabular-nums">{toArabicDigits(score.correct)}</strong> من أصل <strong className="tabular-nums">{toArabicDigits(score.total)}</strong> في سورة {surah.name}.
              {score.correct < score.total
                ? ' تمت إضافة الآيات التي أخطأت فيها تلقائياً إلى قائمة المراجعة الذكية.'
                : ' إتقان ممتاز ما شاء الله!'}
            </p>
            <button
              type="button"
              onClick={() => setSeed((s) => s + 1)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium cursor-pointer mt-2"
              style={{ backgroundColor: 'var(--app-button)', color: 'var(--app-button-text)' }}
            >
              <RotateCcw size={16} />
              <span>جولة اختبار جديدة</span>
            </button>
          </div>
        ) : !currentQuestion ? (
          <div className="flex-1 flex items-center justify-center text-sm" style={{ color: 'var(--app-card-muted)' }}>
            اختر سورة تحتوي على آيات كافية لبدء الاختبار.
          </div>
        ) : currentQuestion.kind === 'fill-blank' ? (
          <>
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--app-card-muted)' }}>
                <span>اختر الكلمة الصحيحة لإكمال الآية</span>
                <span className="tabular-nums">سورة {surah.name} · آية {toArabicDigits(currentQuestion.ayah.number)}</span>
              </div>

              <div className="py-5 px-4 rounded-xl text-center leading-[2.4] font-quran text-2xl md:text-3xl border" style={{ borderColor: 'var(--app-modal-border)', backgroundColor: 'var(--app-modal-surface)' }} dir="rtl">
                {currentQuestion.ayah.words.map((w, idx) => {
                  if (idx === currentQuestion.blankIndex) {
                    const isAnswered = selectedChoice !== null;
                    return (
                      <span
                        key={w.id}
                        className="inline-block mx-1.5 px-3 py-0.5 rounded-lg border-b-2 transition-colors"
                        style={{
                          borderColor: isAnswered ? 'var(--app-success)' : 'var(--app-accent-strong)',
                          color: isAnswered ? 'var(--app-success)' : 'var(--app-accent-strong)',
                          backgroundColor: isAnswered ? 'rgba(46, 139, 87, 0.1)' : 'rgba(200, 162, 106, 0.14)',
                        }}
                      >
                        {isAnswered ? currentQuestion.correctWord : 'ـــــــــ'}
                      </span>
                    );
                  }
                  return <span key={w.id} className="mx-1">{w.arabic}</span>;
                })}
                <span className="text-lg mx-1 opacity-75">﴿{toArabicDigits(currentQuestion.ayah.number)}﴾</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentQuestion.options.map((opt) => {
                const isSelected = selectedChoice === opt;
                const isCorrectOpt = opt === currentQuestion.correctWord;
                const showResult = selectedChoice !== null;

                let borderCol = 'var(--app-modal-border)';
                let bgCol = 'transparent';
                if (showResult && isCorrectOpt) {
                  borderCol = 'var(--app-success)';
                  bgCol = 'rgba(46, 139, 87, 0.12)';
                } else if (showResult && isSelected && !isCorrectOpt) {
                  borderCol = 'var(--app-danger)';
                  bgCol = 'rgba(196, 69, 54, 0.12)';
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={showResult}
                    onClick={() => handleSelectOption(opt)}
                    className="flex items-center justify-between px-4 py-3.5 rounded-xl border text-right transition-all cursor-pointer disabled:cursor-default min-h-[54px]"
                    style={{ borderColor: borderCol, backgroundColor: bgCol }}
                  >
                    <span className="font-quran text-2xl">{opt}</span>
                    {showResult && isCorrectOpt && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold" style={{ color: 'var(--app-success)' }}>
                        <Check size={16} /> صحيح
                      </span>
                    )}
                    {showResult && isSelected && !isCorrectOpt && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold" style={{ color: 'var(--app-danger)' }}>
                        <X size={16} /> خطأ
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--app-card-muted)' }}>
                <span>ما هي الآية التي تلي هذه الآية مباشرة؟</span>
                <span className="tabular-nums">سورة {surah.name} · آية {toArabicDigits(currentQuestion.promptAyah.number)}</span>
              </div>

              <div
                className="py-5 px-4 rounded-xl text-center leading-[2.2] font-quran text-2xl md:text-3xl border"
                style={{ borderColor: 'var(--app-modal-border)', backgroundColor: 'var(--app-modal-surface)' }}
                dir="rtl"
              >
                {currentQuestion.promptAyah.text}
                <span className="text-lg mx-1.5 opacity-75">﴿{toArabicDigits(currentQuestion.promptAyah.number)}﴾</span>
              </div>
            </div>

            <div className="space-y-2.5">
              {currentQuestion.options.map((optAyah) => {
                const isSelected = selectedChoice === optAyah.id;
                const isCorrectOpt = optAyah.id === currentQuestion.correctNextAyah.id;
                const showResult = selectedChoice !== null;

                let borderCol = 'var(--app-modal-border)';
                let bgCol = 'transparent';
                if (showResult && isCorrectOpt) {
                  borderCol = 'var(--app-success)';
                  bgCol = 'rgba(46, 139, 87, 0.12)';
                } else if (showResult && isSelected && !isCorrectOpt) {
                  borderCol = 'var(--app-danger)';
                  bgCol = 'rgba(196, 69, 54, 0.12)';
                }

                return (
                  <button
                    key={optAyah.id}
                    type="button"
                    disabled={showResult}
                    onClick={() => handleSelectOption(optAyah.id)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-right transition-all cursor-pointer disabled:cursor-default min-h-[54px]"
                    style={{ borderColor: borderCol, backgroundColor: bgCol }}
                  >
                    <span className="font-quran text-xl md:text-2xl leading-relaxed line-clamp-2">{optAyah.text}</span>
                    <div className="shrink-0">
                      {showResult && isCorrectOpt && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap" style={{ color: 'var(--app-success)' }}>
                          <Check size={16} /> الآية {toArabicDigits(optAyah.number)}
                        </span>
                      )}
                      {showResult && isSelected && !isCorrectOpt && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap" style={{ color: 'var(--app-danger)' }}>
                          <X size={16} /> الآية {toArabicDigits(optAyah.number)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* Next Question Footer */}
        {selectedChoice !== null && !isFinished && (
          <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: 'var(--app-modal-border)' }}>
            <span className="text-xs" style={{ color: 'var(--app-card-muted)' }}>
              {selectedChoice === (currentQuestion.kind === 'fill-blank' ? currentQuestion.correctWord : currentQuestion.correctNextAyah.id)
                ? 'أحسنت! ثبتت في سجل إتقانك.'
                : 'تمت جدولة هذه الآية في المراجعة الذكية بعد ٥ دقائق.'}
            </span>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium cursor-pointer min-h-[40px]"
              style={{ backgroundColor: 'var(--app-button)', color: 'var(--app-button-text)' }}
            >
              <span>السؤال التالي</span>
              <ArrowLeft size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SmartQuizView;
