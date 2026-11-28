import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface IndexBoxProps {
  surahs: any[];
  juzs: any[];
  hizbs: any[];
  onSelect: (type: 'surah' | 'juz' | 'hizb' | 'rub' | 'page', id: number) => void;
}

const IndexBox: React.FC<IndexBoxProps> = ({ surahs, juzs, hizbs, onSelect }) => {
  const [activeTab, setActiveTab] = useState<'surah' | 'juz' | 'hizb' | 'rub' | 'page'>('surah');

  const tabs = [
    { id: 'juz', label: 'الجزء' },
    { id: 'surah', label: 'السورة' },
    { id: 'page', label: 'الصفحة' },
    { id: 'rub', label: 'أرباع الأحزاب' },
  ];

  return (
    <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-4xl mx-auto" dir="rtl">
      <div className="flex space-x-2 mb-6 border-b border-gray-200 overflow-x-auto pb-2">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2 font-medium whitespace-nowrap ${activeTab === tab.id ? 'text-emerald-600 border-b-2 border-emerald-600' : 'text-gray-500'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      
      <div className="grid grid-cols-4 gap-4 max-h-96 overflow-y-auto">
        <AnimatePresence mode="wait">
          {activeTab === 'surah' && (
            <motion.div key="surah" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="col-span-4 grid grid-cols-4 gap-2">
              {surahs.map(s => (
                <button key={s.id} onClick={() => onSelect('surah', s.id)} className="p-2 text-center bg-gray-50 rounded hover:bg-emerald-50 text-sm text-black">
                  {s.name}
                </button>
              ))}
            </motion.div>
          )}
          {activeTab === 'juz' && (
            <motion.div key="juz" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="col-span-4 grid grid-cols-4 gap-2">
              {juzs.map(j => (
                <button key={j.id} onClick={() => onSelect('juz', j.id)} className="p-2 text-center bg-gray-50 rounded hover:bg-emerald-50 text-sm text-black">
                  جزء {j.id}
                </button>
              ))}
            </motion.div>
          )}
          {activeTab === 'page' && (
            <motion.div key="page" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="col-span-4 grid grid-cols-4 gap-2">
              {Array.from({ length: 604 }, (_, i) => i + 1).map(p => (
                <button key={p} onClick={() => onSelect('page', p)} className="p-2 text-center bg-gray-50 rounded hover:bg-emerald-50 text-sm text-black">
                  {p}
                </button>
              ))}
            </motion.div>
          )}
          {activeTab === 'rub' && (
            <motion.div key="rub" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="col-span-4 grid grid-cols-4 gap-2">
              {hizbs.map(r => (
                <button key={r.id} onClick={() => onSelect('rub', r.id)} className="p-2 text-center bg-gray-50 rounded hover:bg-emerald-50 text-sm text-black">
                  (ربع {r.rub_el_hizb_number}-حزب {r.hizb_number})
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default IndexBox;
