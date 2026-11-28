import { motion } from "motion/react";

interface CardProps {
  id: string;
  text: string;
  onSwipe: (direction: "right" | "left") => void;
}

export const MemorizationCard = ({ id, text, onSwipe }: CardProps) => {
  return (
    <motion.div
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      onDragEnd={(_, info) => {
        if (info.offset.x > 100) {
          onSwipe("right");
        } else if (info.offset.x < -100) {
          onSwipe("left");
        }
      }}
      className="bg-white p-6 rounded-2xl shadow-md cursor-grab active:cursor-grabbing border border-gray-100"
    >
      <p className="text-xl font-medium text-gray-900">{text}</p>
    </motion.div>
  );
};
