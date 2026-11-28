const https = require('https');

https.get('https://api.quran.com/api/v4/verses/by_chapter/2?language=ar&words=true&word_fields=text_uthmani,text_uthmani_tajweed&per_page=1', (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    const json = JSON.parse(data);
    console.log(JSON.stringify(json.verses[0].words.slice(0, 3), null, 2));
  });
});
