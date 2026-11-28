import { Ayah, Surah } from './quranApi';
import { normalizeArabicText as normalizeArabic } from '../utils/arabicNormalize';

export interface MutashabihMatch {
  id: string;
  surahId: number;
  surahName: string;
  ayahNumber: number;
  text: string;
  differenceHint: string;
  isSameSurah?: boolean;
}

interface CuratedMutashabihGroup {
  id: string;
  hint: string;
  verses: {
    surahId: number;
    surahName: string;
    ayahNumber: number;
    text: string;
  }[];
}

/**
 * Curated high-frequency Quranic Mutashabihat (المتشابهات اللفظية) where memorizers most often confuse wording.
 * Combined with automatic dynamic similarity detection inside the currently loaded Surah.
 */
const CURATED_MUTASHABIHAT: CuratedMutashabihGroup[] = [
  {
    id: 'baqarah_khatam_sawa',
    hint: 'انتبه: «غِشَٰوَةٌ» في البقرة مرفوعة بالضم، وفي الجاثية منصوبة «غِشَٰوَةً»',
    verses: [
      { surahId: 2, surahName: 'البقرة', ayahNumber: 7, text: 'خَتَمَ ٱللَّهُ عَلَىٰ قُلُوبِهِمْ وَعَلَىٰ سَمْعِهِمْ ۖ وَعَلَىٰٓ أَبْصَٰرِهِمْ غِشَٰوَةٌ ۖ وَلَهُمْ عَذَابٌ عَظِيمٌ' },
      { surahId: 45, surahName: 'الجاثية', ayahNumber: 23, text: 'وَخَتَمَ عَلَىٰ سَمْعِهِۦ وَقَلْبِهِۦ وَجَعَلَ عَلَىٰ بَصَرِهِۦ غِشَٰوَةً' },
    ],
  },
  {
    id: 'baqarah_qalu_amanna',
    hint: 'في البقرة ١٤ «إِنَّمَا نَحْنُ مُسْتَهْزِءُونَ»، وفي البقرة ٧٦ «قَالُوٓاْ أَتُحَدِّثُونَهُم»',
    verses: [
      { surahId: 2, surahName: 'البقرة', ayahNumber: 14, text: 'وَإِذَا لَقُواْ ٱلَّذِينَ ءَامَنُواْ قَالُوٓاْ ءَامَنَّا وَإِذَا خَلَوْاْ إِلَىٰ شَيَٰطِينِهِمْ قَالُوٓاْ إِنَّا مَعَكُمْ إِنَّمَا نَحْنُ مُسْتَهْزِءُونَ' },
      { surahId: 2, surahName: 'البقرة', ayahNumber: 76, text: 'وَإِذَا لَقُواْ ٱلَّذِينَ ءَامَنُواْ قَالُوٓاْ ءَامَنَّا وَإِذَا خَلَا بَعْضُهُمْ إِلَىٰ بَعْضٍ قَالُوٓاْ أَتُحَدِّثُونَهُم بِمَا فَتَحَ ٱللَّهُ عَلَيْكُمْ' },
    ],
  },
  {
    id: 'baqarah_35_araf_19',
    hint: 'في البقرة «وَكُلَا مِنْهَا رَغَدًا حَيْثُ شِئْتُمَا»، وفي الأعراف «فَكُلَا مِنْ حَيْثُ شِئْتُمَا» بلا (رغداً) وبـ(الفاء)',
    verses: [
      { surahId: 2, surahName: 'البقرة', ayahNumber: 35, text: 'وَقُلْنَا يَٰٓـَٔادَمُ ٱسْكُنْ أَنتَ وَزَوْجُكَ ٱلْجَنَّةَ وَكُلَا مِنْهَا رَغَدًا حَيْثُ شِئْتُمَا وَلَا تَقْرَبَا هَٰذِهِ ٱلشَّجَرَةَ فَتَكُونَا مِنَ ٱلظَّٰلِمِينَ' },
      { surahId: 7, surahName: 'الأعراف', ayahNumber: 19, text: 'وَيَٰٓـَٔادَمُ ٱسْكُنْ أَنتَ وَزَوْجُكَ ٱلْجَنَّةَ فَكُلَا مِنْ حَيْثُ شِئْتُمَا وَلَا تَقْرَبَا هَٰذِهِ ٱلشَّجَرَةَ فَتَكُونَا مِنَ ٱلظَّٰلِمِينَ' },
    ],
  },
  {
    id: 'baqarah_40_47_122',
    hint: 'في ٤٠ «وَأَوْفُواْ بِعَهْدِىٓ»، وفي ٤٧ و١٢٢ «وَأَنِّى فَضَّلْتُكُمْ عَلَى ٱلْعَٰلَمِينَ»',
    verses: [
      { surahId: 2, surahName: 'البقرة', ayahNumber: 40, text: 'يَٰبَنِىٓ إِسْرَٰٓءِيلَ ٱذْكُرُواْ نِعْمَتِىَ ٱلَّتِىٓ أَنْعَمْتُ عَلَيْكُمْ وَأَوْفُواْ بِعَهْدِىٓ أُوفِ بِعَهْدِكُمْ وَإِيَّٰىَ فَٱرْهَبُونِ' },
      { surahId: 2, surahName: 'البقرة', ayahNumber: 47, text: 'يَٰبَنِىٓ إِسْرَٰٓءِيلَ ٱذْكُرُواْ نِعْمَتِىَ ٱلَّتِىٓ أَنْعَمْتُ عَلَيْكُمْ وَأَنِّى فَضَّلْتُكُمْ عَلَى ٱلْعَٰلَمِينَ' },
      { surahId: 2, surahName: 'البقرة', ayahNumber: 122, text: 'يَٰبَنِىٓ إِسْرَٰٓءِيلَ ٱذْكُرُواْ نِعْمَتِىَ ٱلَّتِىٓ أَنْعَمْتُ عَلَيْكُمْ وَأَنِّى فَضَّلْتُكُمْ عَلَى ٱلْعَٰلَمِينَ' },
    ],
  },
  {
    id: 'baqarah_48_123',
    hint: 'في ٤٨ قُدِّم «شَفَٰعَةٌ» على «عَدْلٌ»، وفي ١٢٣ قُدِّم «عَدْلٌ» على «شَفَٰعَةٌ» (شفع ٤٨ — عدل ١٢٣)',
    verses: [
      { surahId: 2, surahName: 'البقرة', ayahNumber: 48, text: 'وَٱتَّقُواْ يَوْمًا لَّا تَجْزِى نَفْسٌ عَن نَّفْسٍ شَيْـًٔا وَلَا يُقْبَلُ مِنْهَا شَفَٰعَةٌ وَلَا يُؤْخَذُ مِنْهَا عَدْلٌ وَلَا هُمْ يُنصَرُونَ' },
      { surahId: 2, surahName: 'البقرة', ayahNumber: 123, text: 'وَٱتَّقُواْ يَوْمًا لَّا تَجْزِى نَفْسٌ عَن نَّفْسٍ شَيْـًٔا وَلَا يُقْبَلُ مِنْهَا عَدْلٌ وَلَا تَنفَعُهَا شَفَٰعَةٌ وَلَا هُمْ يُنصَرُونَ' },
    ],
  },
  {
    id: 'baqarah_49_araf_141_ibrahim_6',
    hint: 'في البقرة ٤٩ «يُذَبِّحُونَ» بلا واو، وفي إبراهيم ٦ «وَيُذَبِّحُونَ» بالواو، وفي الأعراف ١٤١ «يُقَتِّلُونَ»',
    verses: [
      { surahId: 2, surahName: 'البقرة', ayahNumber: 49, text: 'وَإِذْ نَجَّيْنَٰكُم مِّنْ ءَالِ فِرْعَوْنَ يَسُومُونَكُمْ سُوٓءَ ٱلْعَذَابِ يُذَبِّحُونَ أَبْنَآءَكُمْ وَيَسْتَحْيُونَ نِسَآءَكُمْ ۚ وَفِى ذَٰلِكُم بَلَآءٌ مِّن رَّبِّكُمْ عَظِيمٌ' },
      { surahId: 7, surahName: 'الأعراف', ayahNumber: 141, text: 'وَإِذْ أَنجَيْنَٰكُم مِّنْ ءَالِ فِرْعَوْنَ يَسُومُونَكُمْ سُوٓءَ ٱلْعَذَابِ ۖ يُقَتِّلُونَ أَبْنَآءَكُمْ وَيَسْتَحْيُونَ نِسَآءَكُمْ' },
      { surahId: 14, surahName: 'إبراهيم', ayahNumber: 6, text: 'إِذْ أَنجَىٰكُم مِّنْ ءَالِ فِرْعَوْنَ يَسُومُونَكُمْ سُوٓءَ ٱلْعَذَابِ وَيُذَبِّحُونَ أَبْنَآءَكُمْ وَيَسْتَحْيُونَ نِسَآءَكُمْ' },
    ],
  },
  {
    id: 'baqarah_58_araf_161',
    hint: 'في البقرة «وَقُولُواْ حِطَّةٌ نَّغْفِرْ لَكُمْ» و«وَسَنَزِيدُ»؛ وفي الأعراف «وَسَنَزِيدُ ٱلْمُحْسِنِينَ» مع تقديم «قُولُواْ حِطَّةٌ» قبل «وَٱدْخُلُواْ»',
    verses: [
      { surahId: 2, surahName: 'البقرة', ayahNumber: 58, text: 'وَإِذْ قُلْنَا ٱدْخُلُواْ هَٰذِهِ ٱلْقَرْيَةَ فَكُلُواْ مِنْهَا حَيْثُ شِئْتُمْ رَغَدًا وَٱدْخُلُواْ ٱلْبَابَ سُجَّدًا وَقُولُواْ حِطَّةٌ نَّغْفِرْ لَكُمْ خَطَٰيَٰكُمْ ۚ وَسَنَزِيدُ ٱلْمُحْسِنِينَ' },
      { surahId: 7, surahName: 'الأعراف', ayahNumber: 161, text: 'وَإِذْ قِيلَ لَهُمُ ٱسْكُنُواْ هَٰذِهِ ٱلْقَرْيَةَ وَكُلُواْ مِنْهَا حَيْثُ شِئْتُمْ وَقُولُواْ حِطَّةٌ وَٱدْخُلُواْ ٱلْبَابَ سُجَّدًا نَّغْفِرْ لَكُمْ خَطِيٓـَٰتِكُمْ ۚ سَنَزِيدُ ٱلْمُحْسِنِينَ' },
    ],
  },
  {
    id: 'baqarah_62_maidah_69',
    hint: 'في البقرة ٦٢ «وَٱلنَّصَٰرَىٰ وَٱلصَّٰبِـِٔينَ»، وفي المائدة ٦٩ قُدِّم «وَٱلصَّٰبِـُٔونَ» مرفوعاً قبل «وَٱلنَّصَٰرَىٰ»',
    verses: [
      { surahId: 2, surahName: 'البقرة', ayahNumber: 62, text: 'إِنَّ ٱلَّذِينَ ءَامَنُواْ وَٱلَّذِينَ هَادُواْ وَٱلنَّصَٰرَىٰ وَٱلصَّٰبِـِٔينَ مَنْ ءَامَنَ بِٱللَّهِ وَٱلْيَوْمِ ٱلْـَٔاخِرِ وَعَمِلَ صَٰلِحًا فَلَهُمْ أَجْرُهُمْ عِندَ رَبِّهِمْ وَلَا خَوْفٌ عَلَيْهِمْ وَلَا هُمْ يَحْزَنُونَ' },
      { surahId: 5, surahName: 'المائدة', ayahNumber: 69, text: 'إِنَّ ٱلَّذِينَ ءَامَنُواْ وَٱلَّذِينَ هَادُواْ وَٱلصَّٰبِـُٔونَ وَٱلنَّصَٰرَىٰ مَنْ ءَامَنَ بِٱللَّهِ وَٱلْيَوْمِ ٱلْـَٔاخِرِ وَعَمِلَ صَٰلِحًا فَلَا خَوْفٌ عَلَيْهِمْ وَلَا هُمْ يَحْزَنُونَ' },
    ],
  },
  {
    id: 'baqarah_126_ibrahim_35',
    hint: 'في البقرة «بَلَدًا ءَامِنًا» نكرة، وفي إبراهيم «هَٰذَا ٱلْبَلَدَ ءَامِنًا» معرفة بـ(ال)',
    verses: [
      { surahId: 2, surahName: 'البقرة', ayahNumber: 126, text: 'وَإِذْ قَالَ إِبْرَٰهِـۧمُ رَبِّ ٱجْعَلْ هَٰذَا بَلَدًا ءَامِنًا وَٱرْزُقْ أَهْلَهُۥ مِنَ ٱلثَّمَرَٰتِ' },
      { surahId: 14, surahName: 'إبراهيم', ayahNumber: 35, text: 'وَإِذْ قَالَ إِبْرَٰهِيمُ رَبِّ ٱجْعَلْ هَٰذَا ٱلْبَلَدَ ءَامِنًا وَٱجْنُبْنِى وَبَنِىَّ أَن نَّعْبُدَ ٱلْأَصْنَامَ' },
    ],
  },
  {
    id: 'baqarah_134_141',
    hint: 'تتشابه الآيتان تماماً لفظاً، لكن ١٣٤ بعد قصة يعقوب، و١٤١ بعد الرد على اليهود والنصارى',
    verses: [
      { surahId: 2, surahName: 'البقرة', ayahNumber: 134, text: 'تِلْكَ أُمَّةٌ قَدْ خَلَتْ ۖ لَهَا مَا كَسَبَتْ وَلَكُم مَّا كَسَبْتُمْ ۖ وَلَا تُسْـَٔلُونَ عَمَّا كَانُواْ يَعْمَلُونَ' },
      { surahId: 2, surahName: 'البقرة', ayahNumber: 141, text: 'تِلْكَ أُمَّةٌ قَدْ خَلَتْ ۖ لَهَا مَا كَسَبَتْ وَلَكُم مَّا كَسَبْتُمْ ۖ وَلَا تُسْـَٔلُونَ عَمَّا كَانُواْ يَعْمَلُونَ' },
    ],
  },
  {
    id: 'baqarah_136_imran_84',
    hint: 'في البقرة ١٣٦ «قُولُوٓاْ ءَامَنَّا... وَمَآ أُنزِلَ إِلَيْنَا» و«أُوتِىَ مُوسَىٰ وَعِيسَىٰ»، وفي آل عمران ٨٤ «قُلْ ءَامَنَّا... وَمَآ أُنزِلَ عَلَيْنَا»',
    verses: [
      { surahId: 2, surahName: 'البقرة', ayahNumber: 136, text: 'قُولُوٓاْ ءَامَنَّا بِٱللَّهِ وَمَآ أُنزِلَ إِلَيْنَا وَمَآ أُنزِلَ إِلَىٰٓ إِبْرَٰهِـۧمَ وَإِسْمَٰعِيلَ وَإِسْحَٰقَ وَيَعْقُوبَ وَٱلْأَسْبَاطِ' },
      { surahId: 3, surahName: 'آل عمران', ayahNumber: 84, text: 'قُلْ ءَامَنَّا بِٱللَّهِ وَمَآ أُنزِلَ عَلَيْنَا وَمَآ أُنزِلَ عَلَىٰٓ إِبْرَٰهِيمَ وَإِسْمَٰعِيلَ وَإِسْحَٰقَ وَيَعْقُوبَ وَٱلْأَسْبَاطِ' },
    ],
  },
  {
    id: 'baqarah_173_nahl_115',
    hint: 'في البقرة «بِهِۦ لِغَيْرِ ٱللَّهِ» وفي النحل ١١٥ «لِغَيْرِ ٱللَّهِ بِهِۦ» (بتقديم لغير الله)',
    verses: [
      { surahId: 2, surahName: 'البقرة', ayahNumber: 173, text: 'إِنَّمَا حَرَّمَ عَلَيْكُمُ ٱلْمَيْتَةَ وَٱلدَّمَ وَلَحْمَ ٱلْخِنزِيرِ وَمَآ أُهِلَّ بِهِۦ لِغَيْرِ ٱللَّهِ ۖ فَمَنِ ٱضْطُرَّ غَيْرَ بَاغٍ وَلَا عَادٍ فَلَآ إِثْمَ عَلَيْهِ' },
      { surahId: 16, surahName: 'النحل', ayahNumber: 115, text: 'إِنَّمَا حَرَّمَ عَلَيْكُمُ ٱلْمَيْتَةَ وَٱلدَّمَ وَلَحْمَ ٱلْخِنزِيرِ وَمَآ أُهِلَّ لِغَيْرِ ٱللَّهِ بِهِۦ ۖ فَمَنِ ٱضْطُرَّ غَيْرَ بَاغٍ وَلَا عَادٍ فَإِنَّ ٱللَّهَ غَفُورٌ رَّحِيمٌ' },
    ],
  },
  {
    id: 'mulk_5_saffat_6',
    hint: 'في الملك «وَلَقَدْ زَيَّنَّا ٱلسَّمَآءَ ٱلدُّنْيَا بِمَصَٰبِيحَ» وفي الصافات «إِنَّا زَيَّنَّا ٱلسَّمَآءَ ٱلدُّنْيَا بِزِينَةٍ ٱلْكَوَاكِبِ»',
    verses: [
      { surahId: 67, surahName: 'الملك', ayahNumber: 5, text: 'وَلَقَدْ زَيَّنَّا ٱلسَّمَآءَ ٱلدُّنْيَا بِمَصَٰبِيحَ وَجَعَلْنَٰهَا رُجُومًا لِّلشَّيَٰطِينِ' },
      { surahId: 37, surahName: 'الصافات', ayahNumber: 6, text: 'إِنَّا زَيَّنَّا ٱلسَّمَآءَ ٱلدُّنْيَا بِزِينَةٍ ٱلْكَوَاكِبِ' },
    ],
  },
  {
    id: 'mulk_25_yasin_48_yunus_48',
    hint: 'تتكرر «وَيَقُولُونَ مَتَىٰ هَٰذَا ٱلْوَعْدُ إِن كُنتُمْ صَٰدِقِينَ» في ٦ سور (يونس، الأنبياء، النمل، سبأ، يس، الملك) — اربطها بجواب «قُلْ» بعدها!',
    verses: [
      { surahId: 67, surahName: 'الملك', ayahNumber: 25, text: 'وَيَقُولُونَ مَتَىٰ هَٰذَا ٱلْوَعْدُ إِن كُنتُمْ صَٰدِقِينَ' },
      { surahId: 36, surahName: 'يس', ayahNumber: 48, text: 'وَيَقُولُونَ مَتَىٰ هَٰذَا ٱلْوَعْدُ إِن كُنتُمْ صَٰدِقِينَ' },
      { surahId: 10, surahName: 'يونس', ayahNumber: 48, text: 'وَيَقُولُونَ مَتَىٰ هَٰذَا ٱلْوَعْدُ إِن كُنتُمْ صَٰدِقِينَ' },
      { surahId: 21, surahName: 'الأنبياء', ayahNumber: 38, text: 'وَيَقُولُونَ مَتَىٰ هَٰذَا ٱلْوَعْدُ إِن كُنتُمْ صَٰدِقِينَ' },
    ],
  },
  {
    id: 'kafirun_3_5',
    hint: 'في الكافرون: الآية ٣ و٥ متطابقتان تماماً «وَلَآ أَنتُمْ عَٰبِدُونَ مَآ أَعْبُدُ»، ويميز ما بينهما الآية ٤ «وَلَآ أَنَا۠ عَابِدٌ مَّا عَبَدتُّمْ»',
    verses: [
      { surahId: 109, surahName: 'الكافرون', ayahNumber: 3, text: 'وَلَآ أَنتُمْ عَٰبِدُونَ مَآ أَعْبُدُ' },
      { surahId: 109, surahName: 'الكافرون', ayahNumber: 5, text: 'وَلَآ أَنتُمْ عَٰبِدُونَ مَآ أَعْبُدُ' },
    ],
  },
  {
    id: 'ghashiyah_mutaffifin_naba',
    hint: 'في النبأ «إِنَّ لِلْمُتَّقِينَ مَفَازًا»، وفي المطففين «إِنَّ ٱلْأَبْرَارَ لَفِى نَعِيمٍ» (تكررت في الانفطار والمطففين)',
    verses: [
      { surahId: 82, surahName: 'الانفطار', ayahNumber: 13, text: 'إِنَّ ٱلْأَبْرَارَ لَفِى نَعِيمٍ' },
      { surahId: 83, surahName: 'المطففين', ayahNumber: 22, text: 'إِنَّ ٱلْأَبْرَارَ لَفِى نَعِيمٍ' },
    ],
  },
  {
    id: 'infitar_mutaffifin_ma_adraka',
    hint: 'في الانفطار تكرر السؤال مرتين: «وَمَآ أَدْرَىٰكَ مَا يَوْمُ ٱلدِّينِ» ثم «ثُمَّ مَآ أَدْرَىٰكَ مَا يَوْمُ ٱلدِّينِ»',
    verses: [
      { surahId: 82, surahName: 'الانفطار', ayahNumber: 17, text: 'وَمَآ أَدْرَىٰكَ مَا يَوْمُ ٱلدِّينِ' },
      { surahId: 82, surahName: 'الانفطار', ayahNumber: 18, text: 'ثُمَّ مَآ أَدْرَىٰكَ مَا يَوْمُ ٱلدِّينِ' },
    ],
  },
  {
    id: 'fajr_nafs_mutmainnah',
    hint: 'انتبه في الغاشية ٢١ «فَذَكِّرْ إِنَّمَآ أَنتَ مُذَكِّرٌ»، وفي الأعلى ٩ «فَذَكِّرْ إِن نَّفَعَتِ ٱلذِّكْرَىٰ»',
    verses: [
      { surahId: 87, surahName: 'الأعلى', ayahNumber: 9, text: 'فَذَكِّرْ إِن نَّفَعَتِ ٱلذِّكْرَىٰ' },
      { surahId: 88, surahName: 'الغاشية', ayahNumber: 21, text: 'فَذَكِّرْ إِنَّمَآ أَنتَ مُذَكِّرٌ' },
    ],
  },
  {
    id: 'imran_18_anfal_60',
    hint: 'في آل عمران ١٨ «شَهِدَ ٱللَّهُ أَنَّهُۥ لَآ إِلَٰهَ إِلَّا هُوَ»، اربطها بخاتمة «ٱلْعَزِيزُ ٱلْحَكِيمُ»',
    verses: [
      { surahId: 3, surahName: 'آل عمران', ayahNumber: 6, text: 'لَآ إِلَٰهَ إِلَّا هُوَ ٱلْعَزِيزُ ٱلْحَكِيمُ' },
      { surahId: 3, surahName: 'آل عمران', ayahNumber: 18, text: 'شَهِدَ ٱللَّهُ أَنَّهُۥ لَآ إِلَٰهَ إِلَّا هُوَ وَٱلْمَلَٰٓئِكَةُ وَأُوْلُواْ ٱلْعِلْمِ قَآئِمًۢا بِٱلْقِسْطِ ۚ لَآ إِلَٰهَ إِلَّا هُوَ ٱلْعَزِيزُ ٱلْحَكِيمُ' },
    ],
  },
  {
    id: 'kahf_qala_innaka',
    hint: 'في الكهف ٦٧ «قَالَ إِنَّكَ لَن تَسْتَطِيعَ مَعِىَ صَبْرًا»، وفي ٧٢ و٧٥ زاد «أَلَمْ أَقُلْ» (وفي ٧٥ زاد «لَّكَ»)',
    verses: [
      { surahId: 18, surahName: 'الكهف', ayahNumber: 67, text: 'قَالَ إِنَّكَ لَن تَسْتَطِيعَ مَعِىَ صَبْرًا' },
      { surahId: 18, surahName: 'الكهف', ayahNumber: 72, text: 'قَالَ أَلَمْ أَقُلْ إِنَّكَ لَن تَسْتَطِيعَ مَعِىَ صَبْرًا' },
      { surahId: 18, surahName: 'الكهف', ayahNumber: 75, text: 'قَالَ أَلَمْ أَقُل لَّكَ إِنَّكَ لَن تَسْتَطِيعَ مَعِىَ صَبْرًا' },
    ],
  },
];

const STOP_WORDS = new Set([
  'في', 'من', 'علي', 'على', 'الي', 'إلى', 'عن', 'ان', 'أن', 'إن', 'ما', 'لا', 'ولا',
  'هو', 'هم', 'الذي', 'الذين', 'التي', 'كان', 'قال', 'قالوا', 'الله', 'يا', 'هذا',
  'هذه', 'ذلك', 'تلك', 'ثم', 'او', 'أو', 'بل', 'قد', 'لقد', 'اذ', 'إذ', 'اذا', 'إذا',
  'لم', 'لن', 'لهم', 'لكم', 'بما', 'وما', 'فان', 'وان', 'وهم', 'وهو', 'منهم', 'فيها',
]);

function tokenizeDistinctive(text: string): string[] {
  return normalizeArabic(text)
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

/**
 * Finds all curated cross-Surah Mutashabihat AND dynamically detects intra-Surah similar verses
 * for any Ayah in the currently loaded Surah.
 */
export function getMutashabihatForAyah(
  surah: Surah | null,
  ayah: Ayah | null
): MutashabihMatch[] {
  if (!surah || !ayah) return [];
  const results: MutashabihMatch[] = [];
  const seenKeys = new Set<string>([`${surah.number}:${ayah.number}`]);

  // 1. Curated cross-Surah & famous Mutashabihat
  for (const group of CURATED_MUTASHABIHAT) {
    const containsThis = group.verses.some(
      (v) => v.surahId === surah.number && v.ayahNumber === ayah.number
    );
    if (!containsThis) continue;

    for (const v of group.verses) {
      const key = `${v.surahId}:${v.ayahNumber}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      results.push({
        id: `${group.id}-${key}`,
        surahId: v.surahId,
        surahName: v.surahName,
        ayahNumber: v.ayahNumber,
        text: v.text,
        differenceHint: group.hint,
        isSameSurah: v.surahId === surah.number,
      });
    }
  }

  // 2. Dynamic intra-Surah similarity detector (catches subtle repeated/similar verses in ANY Surah!)
  const sourceTokens = tokenizeDistinctive(ayah.text);
  const sourceSet = new Set(sourceTokens);
  if (sourceSet.size >= 3) {
    const dynamicCandidates: { score: number; other: Ayah; sharedCount: number }[] = [];
    for (const other of surah.ayahs) {
      if (other.number === ayah.number) continue;
      const key = `${surah.number}:${other.number}`;
      if (seenKeys.has(key)) continue;

      const otherTokens = tokenizeDistinctive(other.text);
      if (otherTokens.length < 3) continue;
      const otherSet = new Set(otherTokens);

      let shared = 0;
      sourceSet.forEach((tok) => {
        if (otherSet.has(tok)) shared += 1;
      });

      const minLen = Math.min(sourceSet.size, otherSet.size);
      const overlapRatio = shared / Math.max(1, minLen);
      const jaccard = shared / Math.max(1, sourceSet.size + otherSet.size - shared);

      if ((shared >= 3 && overlapRatio >= 0.55) || (shared >= 4 && jaccard >= 0.38)) {
        dynamicCandidates.push({
          score: jaccard + shared * 0.05,
          other,
          sharedCount: shared,
        });
      }
    }

    dynamicCandidates
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .forEach(({ other, sharedCount }) => {
        const key = `${surah.number}:${other.number}`;
        seenKeys.add(key);
        results.push({
          id: `dyn-${surah.number}-${ayah.number}-${other.number}`,
          surahId: surah.number,
          surahName: surah.name,
          ayahNumber: other.number,
          text: other.text,
          differenceHint: `تشابه لفظي داخل سورة ${surah.name} (${sharedCount} كلمات مشتركة) — لاحظ الكلمات المميزة باللون المختلف`,
          isSameSurah: true,
        });
      });
  }

  return results;
}

/**
 * Splits two verses into word tokens marking which words differ between them
 * so the memorizer spots the exact distinction immediately.
 */
export function diffVerseWords(
  baseText: string,
  compareText: string
): {
  baseTokens: { word: string; isDiff: boolean }[];
  compareTokens: { word: string; isDiff: boolean }[];
} {
  const baseWords = baseText.trim().split(/\s+/).filter(Boolean);
  const compareWords = compareText.trim().split(/\s+/).filter(Boolean);

  const baseNormSet = new Set(baseWords.map((w) => normalizeArabic(w)));
  const compareNormSet = new Set(compareWords.map((w) => normalizeArabic(w)));

  return {
    baseTokens: baseWords.map((word) => {
      const n = normalizeArabic(word);
      return { word, isDiff: n.length > 0 && !compareNormSet.has(n) };
    }),
    compareTokens: compareWords.map((word) => {
      const n = normalizeArabic(word);
      return { word, isDiff: n.length > 0 && !baseNormSet.has(n) };
    }),
  };
}
