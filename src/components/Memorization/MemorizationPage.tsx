import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Card {
  id: number;
  text: string;
  greenPoints: number; // 0 to 10
  redPoints: number;
}

const MemorizationPage = () => {
  const [cards, setCards] = useState<Card[]>([
    { id: 1, text: 'بسم الله الرحمن الرحيم', greenPoints: 0, redPoints: 0 },
    { id: 2, text: 'الحمد لله رب العالمين', greenPoints: 0, redPoints: 0 },
    { id: 3, text: 'الرحمن الرحيم', greenPoints: 0, redPoints: 0 },
    { id: 4, text: 'مالك يوم الدين', greenPoints: 0, redPoints: 0 },
  ]);
  const [activeCards, setActiveCards] = useState<Card[]>(cards);
  const [swipedCards, setSwipedCards] = useState<Card[]>([]);

  const handleSwipe = (direction: 'left' | 'right', cardId: number) => {
    setActiveCards((prev) =>
      prev.map((card) => {
        if (card.id === cardId) {
          let { greenPoints, redPoints } = card;
          if (direction === 'right') {
            greenPoints = Math.min(greenPoints + 1, 10);
            if (redPoints > 0) redPoints = Math.max(redPoints - 1, 0);
          } else {
            if (greenPoints > 0) greenPoints = Math.max(greenPoints - 1, 0);
            redPoints = Math.min(redPoints + 1, 10);
          }
          return { ...card, greenPoints, redPoints };
        }
        return card;
      })
    );
  };

  return (
    <div className="flex flex-col items-center justify-center h-screen bg-gray-100 p-4">
      <h1 className="text-2xl font-bold mb-4">نمط التحفيظ</h1>
      <div className="relative w-full max-w-md h-96">
        <AnimatePresence>
          {activeCards.map((card, index) => (
            <motion.div
              key={card.id}
              className="absolute w-full h-full bg-white rounded-xl shadow-lg p-6 flex flex-col items-center justify-center cursor-grab"
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ x: card.greenPoints >= 10 ? 500 : -500, opacity: 0 }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              onDragEnd={(event, info) => {
                if (info.offset.x > 100) handleSwipe('right', card.id);
                else if (info.offset.x < -100) handleSwipe('left', card.id);
              }}
            >
              <p className="text-xl text-center">{card.text}</p>
              <div className="mt-4 flex gap-4">
                <span className="text-green-500 font-bold">خضراء: {card.greenPoints}/10</span>
                <span className="text-red-500 font-bold">حمراء: {card.redPoints}</span>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default MemorizationPage;
