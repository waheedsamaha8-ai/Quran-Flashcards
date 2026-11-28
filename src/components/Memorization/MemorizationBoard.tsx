import { useState } from "react";
import { MemorizationCard } from "./MemorizationCard";

interface CardData {
  id: string;
  text: string;
  greenPoints: number;
  redPoints: number;
}

export const MemorizationBoard = () => {
  const [cards, setCards] = useState<CardData[]>([
    { id: "1", text: "بسم الله الرحمن الرحيم", greenPoints: 0, redPoints: 0 },
    { id: "2", text: "الحمد لله رب العالمين", greenPoints: 0, redPoints: 0 },
    { id: "3", text: "الرحمن الرحيم", greenPoints: 0, redPoints: 0 },
    { id: "4", text: "مالك يوم الدين", greenPoints: 0, redPoints: 0 },
  ]);

  const handleSwipe = (id: string, direction: "right" | "left") => {
    setCards((prevCards) =>
      prevCards.map((card) => {
        if (card.id === id) {
          if (direction === "right") {
            return { ...card, greenPoints: Math.min(card.greenPoints + 1, 10) };
          } else {
            if (card.greenPoints > 0) {
              return { ...card, greenPoints: card.greenPoints - 1 };
            } else {
              return { ...card, redPoints: card.redPoints + 1 };
            }
          }
        }
        return card;
      })
    );
  };

  return (
    <div className="flex flex-col items-center justify-between h-screen p-6 bg-gray-50">
      <div className="flex-1 w-full flex flex-col items-center justify-center gap-4">
        {cards.map((card) => (
          <MemorizationCard
            key={card.id}
            id={card.id}
            text={card.text}
            onSwipe={(dir) => handleSwipe(card.id, dir)}
          />
        ))}
      </div>
      <div className="w-full bg-white p-4 rounded-t-3xl shadow-lg border-t border-gray-200">
        <h2 className="text-lg font-semibold text-gray-700 mb-2">لوحة التحكم</h2>
        <div className="flex gap-4">
          {cards.map((card) => (
            <div key={card.id} className="text-sm">
              {card.text.substring(0, 5)}: 🟢{card.greenPoints} 🔴{card.redPoints}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
