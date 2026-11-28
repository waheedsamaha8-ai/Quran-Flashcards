const https = require('https');
https.get('https://api.quran.com/api/v4/verses/by_chapter/1?language=ar&words=true&word_fields=text_uthmani,translation,audio_url,text_uthmani_tajweed,line_number,page_number&fields=text_uthmani,text_uthmani_tajweed,juz_number,page_number&audio=6&per_page=1', (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    const json = JSON.parse(data);
    const v = json.verses[0];
    console.log("v.audio.url:", v.audio?.url);
    console.log("w.audio_url:", v.words[0].audio_url);
  });
});
