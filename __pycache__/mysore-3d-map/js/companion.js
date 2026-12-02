/**
 * PathaMitra AI Driving Companion Module
 * Personal ChatGPT-style assistant & co-pilot:
 * - Conversation memory, empathy & feelings check-in, jokes & driving wellness
 * - Live Weather (Open-Meteo + Mysuru fallback) & Daily Updates / Headlines
 * - Amazing Facts & Today's Discoveries across any domain (Space, Science, Tech, History, Nature, Body, Mysuru, Math)
 * - External Website Launcher (Spotify, YouTube, Wikipedia, Google, News, or any URL)
 * - Built-in Web Audio Soft Driving Audio + 1-tap Spotify / YouTube / YT Music search launch
 */
window.PathaMitraCompanion = (() => {
  const memory = {
    lastMood: null,
    lastFactDomain: null,
    lastTopic: null,
    lastNewsHeadlines: [],
    lang: 'en',
    factCursor: {},
    jokeIdx: 0,
    turnHistory: []
  };

  // === LOCAL LANGUAGES, VOICE MAKEOVER & TRANSLATION (KANNADA + INDIAN LANGUAGES) ===
  const LANGUAGES = {
    en: {
      code: 'en',
      bcp47: 'en-IN',
      name: 'English',
      nativeName: 'English',
      placeholder: 'Chat, ask routes, weather, news, Kannada...',
      switchedText: '🌐 Language set to English (en-IN). Ask me for voice news, Kannada phrases, weather, or Mysuru routes!',
      switchedSpeech: 'Language set to English.',
      chips: {
        signals: '🚦 Signals ahead',
        trip: '🧭 Current trip',
        weather: '🌦️ Weather',
        music: '🎵 Play music',
        news: '🔊 Read news',
        fact: '🤯 Amazing fact',
        kannada: '🇮🇳 Kannada phrase',
        speed: '⚡ Current speed',
        reverse: '🔄 Reverse route'
      }
    },
    kn: {
      code: 'kn',
      bcp47: 'kn-IN',
      name: 'Kannada',
      nativeName: 'ಕನ್ನಡ',
      placeholder: 'ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ — ಮಾರ್ಗ, ಸುದ್ದಿ, ಹವಾಮಾನ, ಬಸ್...',
      switchedText: '🇮🇳 ಭಾಷೆಯನ್ನು ಕನ್ನಡಕ್ಕೆ (kn-IN) ಬದಲಾಯಿಸಲಾಗಿದೆ! ಈಗ ನೀವು ಮಾರ್ಗಗಳು, ದೈನಂದಿನ ಸುದ್ದಿ ಧ್ವನಿ ಓದು, ಹವಾಮಾನ ಅಥವಾ ಬಸ್ ವಿವರಗಳನ್ನು ಕೇಳಬಹುದು.',
      switchedSpeech: 'ಭಾಷೆಯನ್ನು ಕನ್ನಡಕ್ಕೆ ಬದಲಾಯಿಸಲಾಗಿದೆ. ಶುಭ ಪ್ರಯಾಣ!',
      chips: {
        signals: '🚦 ಮುಂದಿನ ಸಿಗ್ನಲ್',
        trip: '🧭 ಪ್ರಸ್ತುತ ಮಾರ್ಗ',
        weather: '🌦️ ಹವಾಮಾನ',
        music: '🎵 ಸಂಗೀತ ಕೇಳಿ',
        news: '🔊 ಸುದ್ದಿ ಓದಿ',
        fact: '🤯 ಅಚ್ಚರಿಯ ಸಂಗತಿ',
        kannada: '🗣️ ಕನ್ನಡ ವಾಕ್ಯ',
        speed: '⚡ ಪ್ರಸ್ತುತ ವೇಗ',
        reverse: '🔄 ಮಾರ್ಗ ಬದಲಿಸಿ'
      }
    },
    hi: {
      code: 'hi',
      bcp47: 'hi-IN',
      name: 'Hindi',
      nativeName: 'हिन्दी',
      placeholder: 'रास्ता, समाचार, मौसम या संगीत पूछें...',
      switchedText: '🇮🇳 भाषा हिन्दी (hi-IN) में सेट की गई है! अब आप ताज़ा समाचार सुन सकते हैं, रास्ता या मौसम पूछ सकते हैं।',
      switchedSpeech: 'भाषा हिन्दी में सेट की गई है। शुभ यात्रा!',
      chips: {
        signals: '🚦 आगे के सिग्नल',
        trip: '🧭 वर्तमान यात्रा',
        weather: '🌦️ मौसम',
        music: '🎵 संगीत चलाएं',
        news: '🔊 समाचार सुनें',
        fact: '🤯 रोचक तथ्य',
        kannada: '🗣️ कन्नड़ वाक्य',
        speed: '⚡ वर्तमान गति',
        reverse: '🔄 उल्टा रास्ता'
      }
    },
    ta: {
      code: 'ta',
      bcp47: 'ta-IN',
      name: 'Tamil',
      nativeName: 'தமிழ்',
      placeholder: 'வழி, செய்தி, வானிலை அல்லது இசை கேளுங்கள்...',
      switchedText: '🇮🇳 மொழி தமிழுக்கு (ta-IN) மாற்றப்பட்டது! வழி, தினசரி செய்தி வாசிப்பு அல்லது வானிலை கேளுங்கள்.',
      switchedSpeech: 'மொழி தமிழுக்கு மாற்றப்பட்டது.',
      chips: {
        signals: '🚦 அடுத்த சிக்னல்',
        trip: '🧭 தற்போதைய பயணம்',
        weather: '🌦️ வானிலை',
        music: '🎵 இசை',
        news: '🔊 செய்தி வாசிக்க',
        fact: '🤯 வியப்பு தகவல்',
        kannada: '🗣️ கன்னட வாக்கியம்',
        speed: '⚡ வேகம்',
        reverse: '🔄 எதிர் வழி'
      }
    },
    te: {
      code: 'te',
      bcp47: 'te-IN',
      name: 'Telugu',
      nativeName: 'తెలుగు',
      placeholder: 'దారి, వార్తలు, వాతావరణం లేదా సంగీతం అడగండి...',
      switchedText: '🇮🇳 భాష తెలుగుకు (te-IN) మార్చబడింది! దారి, రోజువారీ వార్తల వాయిస్ లేదా వాతావరణం అడగండి.',
      switchedSpeech: 'భాష తెలుగుకు మార్చబడింది.',
      chips: {
        signals: '🚦 ముందు సిగ్నల్స్',
        trip: '🧭 ప్రస్తుత ప్రయాణం',
        weather: '🌦️ వాతావరణం',
        music: '🎵 సంగీతం',
        news: '🔊 వార్తలు చదవండి',
        fact: '🤯 అద్భుత విషయం',
        kannada: '🗣️ కన్నడ వాక్యం',
        speed: '⚡ వేగం',
        reverse: '🔄 రివర్స్ రూట్'
      }
    },
    ml: {
      code: 'ml',
      bcp47: 'ml-IN',
      name: 'Malayalam',
      nativeName: 'മലയാളം',
      placeholder: 'വഴി, വാർത്തകൾ, കാലാവസ്ഥ അല്ലെങ്കിൽ സംഗീതം ചോദിക്കൂ...',
      switchedText: '🇮🇳 ഭാഷ മലയാളത്തിലേക്ക് (ml-IN) മാറ്റി! ഇപ്പോൾ വാർത്തകൾ കേൾക്കാനും വഴി ചോദിക്കാനും കഴിയും.',
      switchedSpeech: 'ഭാഷ മലയാളത്തിലേക്ക് മാറ്റി.',
      chips: {
        signals: '🚦 അടുത്ത സിഗ്നൽ',
        trip: '🧭 നിലവിലെ യാത്ര',
        weather: '🌦️ കാലാവസ്ഥ',
        music: '🎵 സംഗീതം',
        news: '🔊 വാർത്ത വായിക്കുക',
        fact: '🤯 കൗതുക വിവരം',
        kannada: '🗣️ കന്നഡ വാക്യം',
        speed: '⚡ വേഗത',
        reverse: '🔄 മടക്കയാത്ര'
      }
    }
  };

  const LANG_ALIASES = {
    en: 'en', english: 'en',
    kn: 'kn', kannada: 'kn', kanada: 'kn', karnataka: 'kn',
    hi: 'hi', hindi: 'hi',
    ta: 'ta', tamil: 'ta',
    te: 'te', telugu: 'te',
    ml: 'ml', malayalam: 'ml'
  };

  const PHRASEBOOK = [
    {
      keys: ['where is the bus stop', 'bus stop', 'where is bus stand'],
      kn: 'ಬಸ್ ನಿಲ್ದಾಣ ಎಲ್ಲಿದೆ?', knPron: 'Bas nildaana ellide?',
      hi: 'बस स्टॉप कहाँ है?', hiPron: 'Bus stop kahaan hai?',
      ta: 'பேருந்து நிறுத்தம் எங்கே உள்ளது?', taPron: 'Perundhu nirutham enge ulladhu?',
      te: 'బస్సు స్టాప్ ఎక్కడ ఉంది?', tePron: 'Bus stop ekkada undi?',
      ml: 'ബസ് സ്റ്റോപ്പ് എവിടെയാണ്?', mlPron: 'Bus stop evideyaanu?'
    },
    {
      keys: ['hello', 'hi', 'namaste', 'namaskara'],
      kn: 'ನಮಸ್ಕಾರ! ನಿಮಗೆ ಶುಭ ಪ್ರಯಾಣವಾಗಲಿ.', knPron: 'Namaskaara! Nimage shubha prayaanavaagali.',
      hi: 'नमस्ते! आपकी यात्रा मंगलमय हो।', hiPron: 'Namaste! Aapki yatra mangalmay ho.',
      ta: 'வணக்கம்! இனிய பயணம் அமையட்டும்.', taPron: 'Vanakkam! Iniya payanam amaiyattum.',
      te: 'నమస్కారం! మీ ప్రయాణం శుభప్రదంగా ఉండాలి.', tePron: 'Namaskaram! Mee prayanam shubhapradanga undali.',
      ml: 'നമസ്കാരം! ശുഭയാത്ര ആശംസിക്കുന്നു.', mlPron: 'Namaskaaram! Shubhayathra.'
    },
    {
      keys: ['thank you', 'thanks'],
      kn: 'ಧನ್ಯವಾದಗಳು.', knPron: 'Dhanyavaadagalu.',
      hi: 'धन्यवाद।', hiPron: 'Dhanyavaad.',
      ta: 'நன்றி.', taPron: 'Nandri.',
      te: 'ధన్యవాదాలు.', tePron: 'Dhanyavaadalu.',
      ml: 'നന്ദി.', mlPron: 'Nandi.'
    },
    {
      keys: ['turn left', 'left turn'],
      kn: 'ಎಡಕ್ಕೆ ತಿರುಗಿ.', knPron: 'Edakke tirugi.',
      hi: 'बाएँ मुड़ें।', hiPron: 'Baayein mudein.',
      ta: 'இடதுபுறம் திரும்பவும்.', taPron: 'Idadhupuram thirumbavum.',
      te: 'ఎడమ వైపు తిరగండి.', tePron: 'Edama vaipu tiragandi.',
      ml: 'ഇടത്തോട്ട് തിരിയുക.', mlPron: 'Idathottu thiriyuka.'
    },
    {
      keys: ['turn right', 'right turn'],
      kn: 'ಬಲಕ್ಕೆ ತಿರುಗಿ.', knPron: 'Balakke tirugi.',
      hi: 'दाएँ मुड़ें।', hiPron: 'Daayein mudein.',
      ta: 'வலதுபுறம் திரும்பவும்.', taPron: 'Valadhupuram thirumbavum.',
      te: 'కుడి వైపు తిరగండి.', tePron: 'Kudi vaipu tiragandi.',
      ml: 'വലത്തോട്ട് തിരിയുക.', mlPron: 'Valathottu thiriyuka.'
    },
    {
      keys: ['go straight', 'straight ahead'],
      kn: 'ನೇರವಾಗಿ ಮುಂದೆ ಹೋಗಿ.', knPron: 'Neravaagi munde hogi.',
      hi: 'सीधे आगे जाएँ।', hiPron: 'Seedhe aage jaayein.',
      ta: 'நேராக முன்னால் செல்லுங்கள்.', taPron: 'Neraaga munnaal sellungal.',
      te: 'నేరుగా ముందుకు వెళ్ళండి.', tePron: 'Neruga munduku vellandi.',
      ml: 'നേരെ മുന്നോട്ട് പോകുക.', mlPron: 'Nere munnottu pokuka.'
    },
    {
      keys: ['stop here', 'please stop'],
      kn: 'ದಯವಿಟ್ಟು ಇಲ್ಲಿ ನಿಲ್ಲಿಸಿ.', knPron: 'Dayavittu illi nillisi.',
      hi: 'कृपया यहाँ रुकें।', hiPron: 'Kripya yahaan rukein.',
      ta: 'தயவுசெய்து இங்கே நிறுத்தவும்.', taPron: 'Dhayavuseydhu inge nirutthavum.',
      te: 'దయచేసి ఇక్కడ ఆపండి.', tePron: 'Dayachesi ikkada aapandi.',
      ml: 'ദയവായി ഇവിടെ നിർത്തുക.', mlPron: 'Dayavaayi ivide nirthuka.'
    },
    {
      keys: ['how far is mysore palace', 'where is mysore palace', 'mysore palace'],
      kn: 'ಮೈಸೂರು ಅರಮನೆ ಇಲ್ಲಿಂದ ಎಷ್ಟು ದೂರದಲ್ಲಿದೆ?', knPron: 'Mysuru aramane illinda eshtu dooradallide?',
      hi: 'मैसूर पैलेस यहाँ से कितनी दूर है?', hiPron: 'Mysuru palace yahaan se kitni door hai?',
      ta: 'மைசூர் அரண்மனை இங்கிருந்து எவ்வளவு தூரத்தில் உள்ளது?', taPron: 'Mysuru aranmanai ingirundhu evvalavu dhooratthil ulladhu?',
      te: 'మైసూర్ ప్యాలెస్ ఇక్కడి నుండి ఎంత దూరంలో ఉంది?', tePron: 'Mysore palace ikkadi nundi entha dooramlo undi?',
      ml: 'മൈസൂർ കൊട്ടാരം ഇവിടെ നിന്ന് എത്ര ദൂരെയാണ്?', mlPron: 'Mysuru kottaaram ivide ninnu ethra dooreyaanu?'
    },
    {
      keys: ['traffic is heavy', 'heavy traffic', 'traffic jam'],
      kn: 'ಮುಂದೆ ಟ್ರಾಫಿಕ್ ಜಾಸ್ತಿ ಇದೆ, ನಿಧಾನವಾಗಿ ಚಲಿಸಿ.', knPron: 'Munde traffic jaasti ide, nidhaanavaagi chalisi.',
      hi: 'आगे भारी ट्रैफिक है, धीरे चलाएँ।', hiPron: 'Aage bhaari traffic hai, dheere chalaayein.',
      ta: 'முன்னால் போக்குவரத்து நெரிசல் அதிகம், மெதுவாக செல்லுங்கள்.', taPron: 'Munnaal traffic adhigam, medhuvaaga sellungal.',
      te: 'ముందు ట్రాఫిక్ ఎక్కువగా ఉంది, నెమ్మదిగా వెళ్ళండి.', tePron: 'Mundu traffic ekkuvaga undi, nemmadiga vellandi.',
      ml: 'മുന്നിൽ ട്രാഫിക് കൂടുതലാണ്, പതുക്കെ ഓടിക്കുക.', mlPron: 'Munnil traffic kooduthalaanu.'
    },
    {
      keys: ['railway gate is closed', 'railway gate'],
      kn: 'ರೈಲ್ವೆ ಗೇಟ್ ಮುಚ್ಚಿದೆ, ದಯವಿಟ್ಟು ಪರ್ಯಾಯ ಮಾರ್ಗ ಬಳಸಿ.', knPron: 'Railway gate mucchide, dayavittu paryaaya maarga balasi.',
      hi: 'रेलवे फाटक बंद है, कृपया दूसरा रास्ता लें।', hiPron: 'Railway gate band hai, doosra raasta lein.',
      ta: 'ரயில்வே கேட் மூடப்பட்டுள்ளது, மாற்று வழியில் செல்லவும்.', taPron: 'Railway gate moodappattulladhu.',
      te: 'రైల్వే గేట్ మూసి ఉంది, ప్రత్యామ్నాయ దారిలో వెళ్ళండి.', tePron: 'Railway gate moosi undi.',
      ml: 'റെയിൽവേ ഗേറ്റ് അടച്ചിരിക്കുകയാണ്, മറ്റൊരു വഴി തിരഞ്ഞെടുക്കുക.', mlPron: 'Railway gate adachirikkukayaanu.'
    },
    {
      keys: ['emergency help', 'need an ambulance', 'hospital near me', 'where is the hospital'],
      kn: 'ತುರ್ತು ಸಹಾಯ ಬೇಕು! ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆ ಎಲ್ಲಿದೆ?', knPron: 'Turtu sahaaya beku! Hattirada aaspatre ellide?',
      hi: 'आपातकालीन मदद चाहिए! पास का अस्पताल कहाँ है?', hiPron: 'Emergency madad chahiye! Paas ka aspataal kahaan hai?',
      ta: 'அவசர உதவி தேவை! அருகிலுள்ள மருத்துவமனை எங்கே?', taPron: 'Avasara udhavi thevai! Maruthuvamanai enge?',
      te: 'అత్యవసర సహాయం కావాలి! దగ్గరలో ఆసుపత్రి ఎక్కడ ఉంది?', tePron: 'Atyavasara sahayam kaavali! Aasupatri ekkada undi?',
      ml: 'അടിയന്തര സഹായം വേണം! അടുത്തുള്ള ആശുപത്രി എവിടെയാണ്?', mlPron: 'Adiyanthara sahayam venam! Aashupathri evideyaanu?'
    },
    {
      keys: ['good morning'],
      kn: 'ಶುಭೋದಯ! ಸುರಕ್ಷಿತವಾಗಿ ಪ್ರಯಾಣಿಸಿ.', knPron: 'Shubhodaya! Surakshitavaagi prayaanisi.',
      hi: 'सुप्रभात! सुरक्षित यात्रा करें।', hiPron: 'Suprabhat! Surakshit yatra karein.',
      ta: 'காலை வணக்கம்! பாதுகாப்பாக பயணிக்கவும்.', taPron: 'Kaalai vanakkam! Paadhugaappaaga payanikkavum.',
      te: 'శుభోదయం! సురక్షితంగా ప్రయాణించండి.', tePron: 'Shubhodayam! Surakshitanga prayaaninchandi.',
      ml: 'സുപ്രഭാതം! സുരക്ഷിതമായി യാത്ര ചെയ്യുക.', mlPron: 'Suprabhatham! Surakshithamaayi yathra cheyyuka.'
    },
    {
      keys: ['drive safely', 'safe drive', 'be careful'],
      kn: 'ನಿಧಾನವಾಗಿ ಮತ್ತು ಸುರಕ್ಷಿತವಾಗಿ ವಾಹನ ಚಲಾಯಿಸಿ.', knPron: 'Nidhaanavaagi mattu surakshitavaagi vaahana chalaayisi.',
      hi: 'सावधानी और सुरक्षित रूप से गाड़ी चलाएँ।', hiPron: 'Saavdhaani se gaadi chalaayein.',
      ta: 'கவனமாகவும் பாதுகாப்பாகவும் வாகனம் ஓட்டவும்.', taPron: 'Kavanamaaga vaaganam ottavum.',
      te: 'జాగ్రత్తగా మరియు సురక్షితంగా వాహనం నడపండి.', tePron: 'Jagrattaga vaahanam nadapandi.',
      ml: 'ശ്രദ്ധയോടെയും സുരക്ഷിതമായും വണ്ടി ഓടിക്കുക.', mlPron: 'Shraddhayode vandi odikkuka.'
    },
    {
      keys: ['how much does it cost', 'how much', 'fare'],
      kn: 'ಇದಕ್ಕೆ ಎಷ್ಟು ಹಣ ಆಗುತ್ತದೆ?', knPron: 'Idakke eshtu hana aaguttade?',
      hi: 'इसका किराया कितना है?', hiPron: 'Iska kiraya kitna hai?',
      ta: 'இதற்கு எவ்வளவு கட்டணம் ஆகும்?', taPron: 'Idharku evvalavu kattanam aagum?',
      te: 'దీనికి ఎంత ఖర్చవుతుంది?', tePron: 'Deeniki entha kharchavuthundi?',
      ml: 'ഇതിന് എത്ര രൂപയാകും?', mlPron: 'Ithinu ethra roopayaakum?'
    }
  ];

  const translationCache = new Map();

  function detectLanguageCode(text) {
    if (!text) return null;
    const lower = String(text).toLowerCase().trim();
    if (LANGUAGES[lower]) return lower;
    for (const [alias, code] of Object.entries(LANG_ALIASES)) {
      if (new RegExp(`\\b${alias}\\b`, 'i').test(lower)) return code;
    }
    return null;
  }

  function getLanguage() {
    return memory.lang || 'en';
  }

  function setLanguage(code) {
    const normalized = LANGUAGES[code] ? code : (detectLanguageCode(code) || 'en');
    memory.lang = normalized;
    if (typeof localStorage !== 'undefined') {
      try { localStorage.setItem('pathamitra_chat_lang', normalized); } catch (_) {}
    }
    return LANGUAGES[normalized];
  }

  function applyLanguageUI(doc) {
    const rootDoc = doc || (typeof document !== 'undefined' ? document : null);
    if (!rootDoc) return;
    const langCfg = LANGUAGES[getLanguage()] || LANGUAGES.en;
    const sel = rootDoc.getElementById('chatbot-lang-select');
    if (sel && sel.value !== langCfg.code) sel.value = langCfg.code;
    const input = rootDoc.getElementById('chatbot-input');
    if (input) input.placeholder = langCfg.placeholder;
    const chips = rootDoc.querySelectorAll('#chatbot-quick-chips .chat-chip[data-chip-key]');
    chips.forEach((btn) => {
      const key = btn.getAttribute('data-chip-key');
      if (key && langCfg.chips[key]) {
        btn.textContent = langCfg.chips[key];
      }
    });
  }

  function lookupPhrasebook(text, targetLang) {
    const norm = String(text || '').toLowerCase().replace(/[?!.,'"]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!norm) return null;
    let best = null;
    for (const entry of PHRASEBOOK) {
      for (const k of entry.keys) {
        if (norm === k || norm.includes(k) || k.includes(norm)) {
          best = entry;
          break;
        }
      }
      if (best) break;
    }
    if (!best || !best[targetLang]) return null;
    return {
      translated: best[targetLang],
      pronunciation: best[`${targetLang}Pron`] || '',
      source: 'phrasebook'
    };
  }

  async function fetchGoogleTranslate(text, targetLang) {
    if (!text || targetLang === 'en') return null;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
    const cacheKey = `${targetLang}::${text}`;
    if (translationCache.has(cacheKey)) return translationCache.get(cacheKey);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3800);
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text.slice(0, 1200))}`;
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) return null;
      const data = await res.json();
      if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
      const joined = data[0].map((seg) => (Array.isArray(seg) && seg[0] ? seg[0] : '')).join('').trim();
      if (!joined) return null;
      translationCache.set(cacheKey, joined);
      return joined;
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function translateText(text, targetLang = 'kn') {
    const langCfg = LANGUAGES[targetLang] || LANGUAGES.kn;
    if (langCfg.code === 'en') {
      return { translated: text, pronunciation: '', lang: langCfg, source: 'identity' };
    }
    const pb = lookupPhrasebook(text, langCfg.code);
    if (pb) {
      return { translated: pb.translated, pronunciation: pb.pronunciation, lang: langCfg, source: 'phrasebook' };
    }
    const live = await fetchGoogleTranslate(text, langCfg.code);
    if (live) {
      return { translated: live, pronunciation: '', lang: langCfg, source: 'google-translate' };
    }
    return {
      translated: null,
      pronunciation: '',
      lang: langCfg,
      source: 'offline-unavailable'
    };
  }

  const OFFLINE_WORD_HINTS = {
    kn: [
      [/\bCurrent Signal\b/gi, 'ಪ್ರಸ್ತುತ ಸಿಗ್ನಲ್'],
      [/\bActive Route\b/gi, 'ಸಕ್ರಿಯ ಮಾರ್ಗ'],
      [/\bUpcoming Signals?\b/gi, 'ಮುಂದಿನ ಸಿಗ್ನಲ್‌ಗಳು'],
      [/\bWeather\b/gi, 'ಹವಾಮಾನ'],
      [/\bBus Stop\b/gi, 'ಬಸ್ ನಿಲ್ದಾಣ'],
      [/\bHospital\b/gi, 'ಆಸ್ಪತ್ರೆ'],
      [/\bTraffic\b/gi, 'ಟ್ರಾಫಿಕ್'],
      [/\bDrive safe\b/gi, 'ಸುರಕ್ಷಿತವಾಗಿ ಚಲಾಯಿಸಿ']
    ]
  };

  async function translateReplyForActiveLanguage(replyObj) {
    const langCode = getLanguage();
    if (langCode === 'en' || !replyObj) return replyObj;
    const out = typeof replyObj === 'string'
      ? { text: replyObj, speech: replyObj, options: [] }
      : { ...replyObj };
    if (out.skipAutoTranslate || out.speechLang === langCode) return out;

    const liveText = await fetchGoogleTranslate(out.text, langCode);
    const liveSpeech = out.speech && out.speech !== out.text
      ? await fetchGoogleTranslate(out.speech, langCode)
      : liveText;

    if (liveText) {
      out.text = liveText;
      out.speech = liveSpeech || liveText;
      out.speechLang = langCode;
      return out;
    }

    // Offline helpful glossary substitution + phrasebook check
    const pb = lookupPhrasebook(out.text, langCode);
    if (pb) {
      out.text = `${pb.translated}\n(${out.text})`;
      out.speech = pb.translated;
      out.speechLang = langCode;
      return out;
    }
    const rules = OFFLINE_WORD_HINTS[langCode];
    if (rules) {
      let localized = out.text;
      rules.forEach(([re, rep]) => { localized = localized.replace(re, rep); });
      out.text = localized;
    }
    out.speechLang = langCode;
    return out;
  }

  // === VOICE MAKEOVER (NATURAL MULTI-LANGUAGE TRAVEL AUDIO ENGINE) ===
  let activeUtteranceChunks = [];
  let activeUtteranceRefs = [];
  let ttsTimer = null;
  let ttsAudioEl = null;
  let ttsSessionId = 0;

  function cleanSpeechText(text) {
    return String(text || '')
      .replace(/https?:\/\/\S+/g, 'the link shown on your screen')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}]/gu, ' ')
      .replace(/[*_`#>~|]/g, ' ')
      .replace(/[•·]+/g, '. ')
      .replace(/\s*\n+\s*/g, '. ')
      .replace(/\bkm\/h\b/gi, 'kilometers per hour')
      .replace(/\s{2,}/g, ' ')
      .replace(/\.{2,}/g, '.')
      .trim();
  }

  function splitSpeechChunks(cleanText, maxLen = 175) {
    if (!cleanText || cleanText.length <= maxLen) return cleanText ? [cleanText] : [];
    const sentences = cleanText.split(/(?<=[.!?।])\s+/);
    const chunks = [];
    let current = '';
    for (const s of sentences) {
      if (!s) continue;
      if ((current + ' ' + s).trim().length <= maxLen) {
        current = (current ? current + ' ' : '') + s;
      } else {
        if (current) chunks.push(current);
        if (s.length <= maxLen) {
          current = s;
        } else {
          const words = s.split(/\s+/);
          current = '';
          for (const w of words) {
            if ((current + ' ' + w).trim().length <= maxLen) {
              current = (current ? current + ' ' : '') + w;
            } else {
              if (current) chunks.push(current);
              current = w;
            }
          }
        }
      }
    }
    if (current) chunks.push(current);
    return chunks;
  }

  // Strictly match voices supporting the target language prefix (never force en-IN on Kannada Unicode!)
  function pickPreferredVoice(bcp47, voices) {
    if (!Array.isArray(voices) || !voices.length) return null;
    const prefix = String(bcp47 || 'en-IN').split('-')[0].toLowerCase();
    const targetLower = String(bcp47 || 'en-IN').toLowerCase();
    let bestVoice = null;
    let bestScore = -1;
    for (const v of voices) {
      const vLang = String(v.lang || '').toLowerCase();
      let score = 0;
      if (vLang === targetLower) score += 60;
      else if (vLang.startsWith(prefix + '-')) score += 45;
      else if (vLang.startsWith(prefix)) score += 35;
      else continue;
      if (/natural|google|microsoft|neural|enhanced|ravi|heera|neerja|prabhat|gagan|sapna/i.test(v.name || '')) score += 25;
      if (!v.localService) score += 6;
      if (score > bestScore) {
        bestScore = score;
        bestVoice = v;
      }
    }
    return bestVoice;
  }

  function stopVoiceMakeover() {
    ttsSessionId++;
    if (ttsTimer) {
      clearTimeout(ttsTimer);
      ttsTimer = null;
    }
    activeUtteranceChunks = [];
    activeUtteranceRefs = [];
    if (ttsAudioEl) {
      try {
        ttsAudioEl.pause();
        ttsAudioEl.src = '';
      } catch (_) {}
      ttsAudioEl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function playGoogleTtsChunks(chunks, langCode, mySession, onAllFailed) {
    if (typeof Audio === 'undefined' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      if (typeof onAllFailed === 'function') onAllFailed();
      return false;
    }
    const playChunk = (idx) => {
      if (mySession !== ttsSessionId || idx >= chunks.length) return;
      const q = encodeURIComponent(chunks[idx].slice(0, 185));
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(langCode)}&client=tw-ob&q=${q}`;
      const audio = new Audio(url);
      ttsAudioEl = audio;
      audio.onended = () => {
        if (mySession === ttsSessionId) playChunk(idx + 1);
      };
      audio.onerror = () => {
        if (idx === 0 && typeof onAllFailed === 'function') onAllFailed();
      };
      const p = audio.play();
      if (p && p.catch) {
        p.catch(() => {
          if (idx === 0 && typeof onAllFailed === 'function') onAllFailed();
        });
      }
    };
    playChunk(0);
    return true;
  }

  function speakWithVoiceMakeover(text, langCode, fallbackSpeak, fallbackEnglishText) {
    const langCfg = LANGUAGES[langCode || getLanguage()] || LANGUAGES.en;
    const cleaned = cleanSpeechText(text);
    if (!cleaned) return false;

    const mySession = ++ttsSessionId;
    if (ttsTimer) {
      clearTimeout(ttsTimer);
      ttsTimer = null;
    }
    if (ttsAudioEl) {
      try { ttsAudioEl.pause(); ttsAudioEl.src = ''; } catch (_) {}
      ttsAudioEl = null;
    }

    const chunks = splitSpeechChunks(cleaned, 175);
    activeUtteranceChunks = chunks;

    const hasSpeechApi = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
    if (!hasSpeechApi) {
      if (typeof fallbackSpeak === 'function') fallbackSpeak(cleaned);
      return false;
    }

    try {
      const synth = window.speechSynthesis;
      const wasBusy = !!(synth.speaking || synth.pending);
      if (wasBusy) {
        try { synth.cancel(); } catch (_) {}
      }

      const startPlayback = () => {
        if (mySession !== ttsSessionId) return;
        const voices = synth.getVoices ? synth.getVoices() : [];
        const voice = pickPreferredVoice(langCfg.bcp47, voices);

        // If non-English language requested and browser lacks a local voice for it, try Google TTS audio first (online) before phonetic fallback
        if (langCfg.code !== 'en' && voices.length > 0 && !voice) {
          const startedTtsAudio = playGoogleTtsChunks(chunks, langCfg.code, mySession, () => {
            if (mySession !== ttsSessionId) return;
            const enFallback = cleanSpeechText(fallbackEnglishText || '');
            if (enFallback) speakWithVoiceMakeover(enFallback, 'en', fallbackSpeak);
          });
          if (startedTtsAudio) return;
        }

        const speakNext = (idx) => {
          if (mySession !== ttsSessionId || idx >= chunks.length) {
            activeUtteranceChunks = [];
            activeUtteranceRefs = [];
            return;
          }
          const u = new SpeechSynthesisUtterance(chunks[idx]);
          u.lang = voice ? voice.lang : langCfg.bcp47;
          if (voice) u.voice = voice;
          u.rate = langCfg.code === 'en' ? 0.96 : 0.94;
          u.pitch = 1.04;
          u.volume = 1;
          activeUtteranceRefs.push(u);
          u.onend = () => {
            if (mySession === ttsSessionId && activeUtteranceChunks.length) speakNext(idx + 1);
          };
          u.onerror = () => {
            if (mySession !== ttsSessionId) return;
            if (langCfg.code !== 'en' && idx === 0) {
              playGoogleTtsChunks(chunks, langCfg.code, mySession, () => {
                const enFallback = cleanSpeechText(fallbackEnglishText || '');
                if (enFallback) speakWithVoiceMakeover(enFallback, 'en', fallbackSpeak);
              });
            } else {
              speakNext(idx + 1);
            }
          };
          synth.speak(u);
        };
        speakNext(0);
      };

      if (wasBusy) {
        ttsTimer = setTimeout(startPlayback, 45);
      } else {
        startPlayback();
      }
      return true;
    } catch (_) {
      if (typeof fallbackSpeak === 'function') fallbackSpeak(cleaned);
      return false;
    }
  }

  // === BUILT-IN SOFT WEB AUDIO AMBIENT DRIVING SYNTH ===
  let audioCtx = null;
  let audioTimer = null;
  let audioPlaying = false;
  let gainNode = null;

  function stopAmbientAudio() {
    if (audioTimer) {
      clearInterval(audioTimer);
      audioTimer = null;
    }
    if (gainNode && audioCtx) {
      try {
        gainNode.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.12);
      } catch (_) {}
    }
    audioPlaying = false;
    return false;
  }

  function startAmbientAudio(mood = 'calm') {
    if (typeof window === 'undefined') return false;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    try {
      stopAmbientAudio();
      if (!audioCtx) audioCtx = new AudioCtor();
      if (audioCtx.state === 'suspended' && audioCtx.resume) audioCtx.resume();
      gainNode = audioCtx.createGain();
      gainNode.gain.value = 0.045;
      gainNode.connect(audioCtx.destination);

      const chords = mood === 'upbeat'
        ? [[261.63, 329.63, 392.0], [293.66, 369.99, 440.0], [329.63, 415.30, 493.88], [392.0, 493.88, 587.33]]
        : [[220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [261.63, 329.63, 392.0], [196.0, 246.94, 293.66]];
      let step = 0;

      const playChord = () => {
        if (!audioPlaying || !audioCtx || !gainNode) return;
        const notes = chords[step % chords.length];
        step++;
        const now = audioCtx.currentTime;
        notes.forEach((freq) => {
          const osc = audioCtx.createOscillator();
          const noteGain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.value = freq;
          noteGain.gain.setValueAtTime(0.001, now);
          noteGain.gain.linearRampToValueAtTime(0.28, now + 0.35);
          noteGain.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
          osc.connect(noteGain);
          noteGain.connect(gainNode);
          osc.start(now);
          osc.stop(now + 2.35);
        });
      };

      audioPlaying = true;
      playChord();
      audioTimer = setInterval(playChord, 2400);
      return true;
    } catch (_) {
      audioPlaying = false;
      return false;
    }
  }

  function toggleAmbientAudio(mood = 'calm') {
    if (audioPlaying) return stopAmbientAudio();
    return startAmbientAudio(mood);
  }

  // === SPOTIFY, YOUTUBE, EMBEDS & MUSIC-ONLY STOP CONTROLLER ===
  const SP_SAVED_PL_KEY = 'pathamitra_saved_playlists';

  const YOUTUBE_MIX_EMBEDS = {
    calm: 'jfKfPfyJRdk',
    lofi: 'jfKfPfyJRdk',
    relaxing: 'jfKfPfyJRdk',
    upbeat: '4xDzrJKXOOY',
    kannada: 'n_7oE0hJ3p8',
    default: 'jfKfPfyJRdk'
  };

  const musicState = {
    active: false,
    label: '',
    embedUrl: '',
    embedKind: null,
    externalWins: []
  };
  let onMusicUiUpdate = null;

  function notifyMusicUi() {
    if (typeof onMusicUiUpdate === 'function') {
      try { onMusicUiUpdate({ ...musicState, builtInPlaying: audioPlaying }); } catch (_) {}
    }
  }

  function setMusicUiListener(fn) {
    onMusicUiUpdate = fn;
    notifyMusicUi();
  }

  function parseSpotifyResource(raw) {
    const str = String(raw || '').trim();
    const urlMatch = str.match(/https?:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?(playlist|album|track|artist|show|episode)\/([a-zA-Z0-9]+)/i);
    if (urlMatch) {
      const kind = urlMatch[1].toLowerCase();
      const id = urlMatch[2];
      return {
        kind,
        id,
        uri: `spotify:${kind}:${id}`,
        openUrl: `https://open.spotify.com/${kind}/${id}`,
        embedUrl: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0`
      };
    }
    const uriMatch = str.match(/spotify:(playlist|album|track|artist):([a-zA-Z0-9]+)/i);
    if (uriMatch) {
      const kind = uriMatch[1].toLowerCase();
      const id = uriMatch[2];
      return {
        kind,
        id,
        uri: `spotify:${kind}:${id}`,
        openUrl: `https://open.spotify.com/${kind}/${id}`,
        embedUrl: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0`
      };
    }
    return null;
  }

  function parseYouTubeVideoId(raw) {
    const str = String(raw || '').trim();
    const m = str.match(/(?:youtube\.com\/watch\?[^\s]*v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  function getSavedPlaylists() {
    if (typeof localStorage === 'undefined') return [];
    try {
      const arr = JSON.parse(localStorage.getItem(SP_SAVED_PL_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function savePlaylistEntry(name, url) {
    if (typeof localStorage === 'undefined' || !name || !url) return [];
    const list = getSavedPlaylists().filter((p) => p.name.toLowerCase() !== name.toLowerCase());
    list.unshift({ name: name.trim(), url: url.trim() });
    const trimmed = list.slice(0, 12);
    try { localStorage.setItem(SP_SAVED_PL_KEY, JSON.stringify(trimmed)); } catch (_) {}
    return trimmed;
  }

  function findSavedPlaylist(query) {
    const q = String(query || '').toLowerCase().trim();
    if (!q) return null;
    const saved = getSavedPlaylists();
    return saved.find((p) => p.name.toLowerCase() === q || p.name.toLowerCase().includes(q) || q.includes(p.name.toLowerCase())) || null;
  }

  function pickYouTubeEmbedId(query, mood) {
    const q = String(query || '').toLowerCase();
    if (q.includes('kannada')) return YOUTUBE_MIX_EMBEDS.kannada;
    if (mood === 'upbeat' || /\b(party|happy|energetic|upbeat)\b/.test(q)) return YOUTUBE_MIX_EMBEDS.upbeat;
    return YOUTUBE_MIX_EMBEDS.default;
  }

  function openMusicExternalTab(url, label = 'Music Player') {
    if (typeof window === 'undefined' || !window.open) return false;
    try {
      const win = window.open(url, 'pathamitra_music_player');
      if (win) {
        musicState.externalWins.push(win);
      }
      musicState.active = true;
      musicState.label = label;
      notifyMusicUi();
      return !!win;
    } catch (_) {
      return false;
    }
  }

  function mountMusicEmbed(embedUrl, kind, label) {
    musicState.active = true;
    musicState.embedUrl = embedUrl;
    musicState.embedKind = kind;
    musicState.label = label || 'Music Player';
    notifyMusicUi();
  }

  // Stops ONLY Music (Built-in Audio + Embedded YouTube/Spotify Iframes + ALL Spawned Music/YouTube Tabs)
  // NEVER touches traffic signal or navigation TTS voice guidance!
  async function stopAllMusicPlayback() {
    const wasBuiltIn = audioPlaying;
    stopAmbientAudio();

    let clearedEmbed = false;
    if (typeof document !== 'undefined') {
      const embeds = document.querySelectorAll ? document.querySelectorAll('#chatbot-music-iframe, .chat-inline-embed') : [];
      if (embeds && embeds.length) {
        embeds.forEach((iframe) => {
          if (iframe && iframe.contentWindow && iframe.contentWindow.postMessage) {
            try {
              iframe.contentWindow.postMessage('{"event":"command","func":"stopVideo","args":""}', '*');
              iframe.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*');
              iframe.contentWindow.postMessage('{"event":"command","func":"mute","args":""}', '*');
            } catch (_) {}
          }
          try { iframe.src = 'about:blank'; } catch (_) {}
          if (iframe && iframe.remove) iframe.remove();
          clearedEmbed = true;
        });
      }
    }

    let closedTab = false;
    if (Array.isArray(musicState.externalWins) && musicState.externalWins.length) {
      musicState.externalWins.forEach((win) => {
        if (win && !win.closed) {
          try {
            try { win.location.href = 'about:blank'; } catch (_) {}
            win.close();
            closedTab = true;
          } catch (_) {}
        }
      });
    }
    musicState.externalWins = [];
    musicState.embedUrl = '';
    musicState.embedKind = null;
    musicState.active = false;
    musicState.label = '';

    notifyMusicUi();
    return {
      stoppedBuiltIn: wasBuiltIn,
      clearedEmbed,
      closedTab
    };
  }

  // === WEBSITE LAUNCHER DIRECTORY ===
  const SITE_DIRECTORY = [
    { keys: ['spotify'], name: 'Spotify', url: 'https://open.spotify.com' },
    { keys: ['youtube music', 'yt music'], name: 'YouTube Music', url: 'https://music.youtube.com' },
    { keys: ['youtube', 'yt'], name: 'YouTube', url: 'https://www.youtube.com' },
    { keys: ['jiosaavn', 'saavn'], name: 'JioSaavn', url: 'https://www.jiosaavn.com' },
    { keys: ['gaana'], name: 'Gaana', url: 'https://gaana.com' },
    { keys: ['google news', 'news'], name: 'Google News', url: 'https://news.google.com' },
    { keys: ['wikipedia', 'wiki'], name: 'Wikipedia', url: 'https://en.wikipedia.org' },
    { keys: ['google'], name: 'Google', url: 'https://www.google.com' },
    { keys: ['gmail', 'email', 'mail'], name: 'Gmail', url: 'https://mail.google.com' },
    { keys: ['whatsapp'], name: 'WhatsApp Web', url: 'https://web.whatsapp.com' },
    { keys: ['instagram', 'insta'], name: 'Instagram', url: 'https://www.instagram.com' },
    { keys: ['github'], name: 'GitHub', url: 'https://github.com' },
    { keys: ['swiggy'], name: 'Swiggy', url: 'https://www.swiggy.com' },
    { keys: ['zomato'], name: 'Zomato', url: 'https://www.zomato.com' },
    { keys: ['amazon'], name: 'Amazon India', url: 'https://www.amazon.in' },
    { keys: ['flipkart'], name: 'Flipkart', url: 'https://www.flipkart.com' },
    { keys: ['netflix'], name: 'Netflix', url: 'https://www.netflix.com' },
    { keys: ['weather'], name: 'Mysuru Weather', url: 'https://weather.com' },
    { keys: ['chatgpt', 'openai'], name: 'ChatGPT', url: 'https://chatgpt.com' },
    { keys: ['nasa'], name: 'NASA', url: 'https://www.nasa.gov' },
    { keys: ['isro'], name: 'ISRO', url: 'https://www.isro.gov.in' },
    { keys: ['ksrtc'], name: 'KSRTC Official', url: 'https://ksrtc.in' },
    { keys: ['irctc'], name: 'IRCTC Rail', url: 'https://www.irctc.co.in' }
  ];

  // === AMAZING FACTS & DISCOVERIES ACROSS DOMAINS ===
  const FACTS_BY_DOMAIN = {
    space: [
      'Space Discovery: A single day on Venus lasts longer than its entire year — Venus rotates once every 243 Earth days, while orbiting the Sun in 225 days.',
      'Space Fact: Neutron stars are so dense that just one teaspoon of neutron star matter would weigh around 4 billion tons on Earth.',
      'Recent Astronomy Wonder: NASA’s James Webb Space Telescope detected carbon dioxide and methane in the atmosphere of exoplanet K2-18 b, a Hycean world candidate.',
      'Cosmic Fact: Voyagers 1 and 2 are the only spacecraft operating in interstellar space, still sending telemetry over 20 billion kilometers away.',
      'India Space Milestone: ISRO’s Chandrayaan-3 Vikram lander & Pragyan rover made India the first nation to achieve a soft landing near the Moon’s south pole.'
    ],
    science: [
      'Science Fact: Hot water can sometimes freeze faster than cold water under certain conditions — a puzzle known as the Mpemba effect.',
      'Physics Discovery: Scientists at CERN and quantum labs recently demonstrated ultra-precise optical lattice clocks accurate to within 1 second over 30 billion years.',
      'Chemistry Wonder: Gallium is a solid metal at room temperature, yet melts cleanly into liquid right in the palm of your hand at 29.76°C.',
      'Science Fact: Light takes about 8 minutes and 20 seconds to travel from the Sun to your windshield, yet takes ~100,000 years to escape from the Sun’s core to its surface.'
    ],
    tech: [
      'Tech Fact: The entire Apollo 11 Guidance Computer that landed astronauts on the Moon had only 72 KB of ROM — tens of thousands of times less than today’s smartphones.',
      'AI & Smart Traffic Discovery: Real-time Green-Wave GLOSA systems (like PathaMitra!) can cut urban intersection idling emissions by up to 20–25%.',
      'Engineering Wonder: Optical fiber cables carry global internet traffic at ~200,000 km/s through strands of ultra-pure glass thinner than a human hair.',
      'Computing Fact: Solid-state batteries under active R&D aim to double EV range while charging from 10% to 80% in under 12 minutes.'
    ],
    history: [
      'History Discovery: Mysore Palace (Amba Vilas) was illuminated with nearly 100,000 incandescent bulbs during Dasara — earning Mysuru the title "City of Palaces" early in the 20th century.',
      'Archaeology Fact: Underwater LiDAR and ground-penetrating radar continue revealing ancient lost road networks and temple complexes hidden beneath dense rainforest canopies.',
      'History Wonder: Nalanda Mahavihara in ancient India housed over 10,000 students and teachers from across Asia more than 1,500 years ago.',
      'World History Fact: The oldest known mechanical analog computer, the Antikythera mechanism (~100 BCE), accurately predicted eclipses and Olympic cycles.'
    ],
    nature: [
      'Nature Fact: Trees communicate and share nutrients underground through fungal mycorrhizal networks — often nicknamed the "Wood Wide Web".',
      'Ocean Discovery: Over 80% of Earth’s oceans remain unmapped in high resolution; hydrothermal vent ecosystems thrive near boiling deep-sea springs without any sunlight.',
      'Wildlife Wonder: Octopuses have three hearts, blue copper-based blood, and more neurons in their arms than in their central brain.',
      'Biodiversity Fact: Ranganathittu Bird Sanctuary right outside Mysuru hosts painted storks, spoonbills, and river terns migrating across continents.'
    ],
    body: [
      'Human Body Fact: Your brain uses roughly 20% of your body’s total energy even while accounting for only about 2% of your weight — staying hydrated keeps reaction times sharp while driving!',
      'Neuroscience Discovery: Listening to music you enjoy triggers dopamine release in the striatum, lowering stress hormones during heavy traffic.',
      'Biology Fact: Your heart beats roughly 100,000 times a day and pumps about 7,200 liters of blood continuously without resting.',
      'Eye Fact: The human eye can distinguish around 10 million different colors and refocuses instantaneously between road signs and distant signals.'
    ],
    mysuru: [
      'Mysuru Heritage Fact: Krishnarajasagar (KRS) Dam, built in 1931 across the Cauvery near Mysuru under Sir M. Visvesvaraya, was one of Asia’s first dams with automatic sluice gates.',
      'Mysuru Culture Fact: Mysuru is the birthplace of Ashtanga Yoga and world-famous Mysore Pak, Mysore Silk, and traditional Mysuru Dasara celebrations.',
      'Mysuru Wildlife Fact: Chamundi Hill sits at ~1,065 m elevation overlooking the entire city and serves as a natural green lung for Mysuru.',
      'Smart City Fact: Mysuru’s radial ring-road network (Outer Ring Road + Hunsur/KRS/Bannur radials) makes Green-Wave signal coordination especially effective.'
    ],
    math: [
      'Math Fact: 2,520 is the smallest positive number evenly divisible by every integer from 1 through 10.',
      'Number Pattern Wonder: Multiplying 111,111,111 × 111,111,111 gives 12345678987654321 — a perfect numeric palindrome.',
      'Geometry Fact: Among all shapes with the same perimeter, a circle encloses the maximum possible area — which is why wheels and traffic roundabouts are circular!'
    ]
  };

  const JOKES = [
    'Why did the traffic light turn red? Because it would be embarrassing to change in front of all those cars!',
    'What do you call a sleeping dinosaur stuck at K.R. Circle? A dino-snore!',
    'Why don’t scientists trust atoms? Because they make up everything — even rush-hour excuses!',
    'My GPS told me to take a "short detour through peaceful streets" — I think it just wanted to admire Mysore Palace too.',
    'Why did the bicycle fall over near Kukkarahalli Lake? Because it was two-tired!'
  ];

  const JOKES_BY_LANG = {
    en: JOKES,
    kn: [
      'ಟ್ರಾಫಿಕ್ ಲೈಟ್ ಯಾಕೆ ಕೆಂಪಾಯಿತು ಗೊತ್ತಾ? ಎಲ್ಲಾ ಕಾರುಗಳ ಮುಂದೆ ಬಣ್ಣ ಬದಲಿಸಲು ನಾಚಿಕೆ ಆಯಿತಂತೆ!',
      'ಕೆ.ಆರ್. ಸರ್ಕಲ್‌ನಲ್ಲಿ ನಿದ್ದೆ ಮಾಡುತ್ತಿದ್ದ ಡೈನೋಸಾರ್‌ಗೆ ಏನು ಕರೆಯುತ್ತಾರೆ? ಡೈನೋ-ಸ್ನೋರ್!',
      'ಕುಕ್ಕರಹಳ್ಳಿ ಕೆರೆ ಹತ್ತಿರ ಸೈಕಲ್ ಯಾಕೆ ಬಿತ್ತು? ಯಾಕಂದ್ರೆ ಅದಕ್ಕೆ ತುಂಬಾ ಟು-ಟೈರ್ಡ್ ಆಗಿತ್ತಂತೆ!',
      'ನನ್ನ ಜಿಪಿಎಸ್ ಶಾಂತ ರಸ್ತೆಯಲ್ಲಿ ಹೋಗೋಣ ಅಂದಿತು — ಅದು ಕೂಡ ಮೈಸೂರು ಅರಮನೆ ನೋಡೋಕೆ ಆಸೆ ಪಟ್ಟಿರಬೇಕು!'
    ],
    hi: [
      'ट्रैफिक लाइट लाल क्यों हो गई? क्योंकि इतनी सारी गाड़ियों के सामने रंग बदलने में उसे शर्म आ गई!',
      'साइकिल झील के पास क्यों गिर गई? क्योंकि वह टू-टायर्ड यानी बहुत थकी हुई थी!',
      'मेरे जीपीएस ने कहा शांत रास्ते से चलते हैं — शायद उसे भी मैसूर पैलेस देखना था!'
    ],
    ta: [
      'டிராஃபிக் சிக்னல் ஏன் சிவப்பானது? இவ்வளவு கார்களின் முன்னால் நிறம் மாற வெட்கப்பட்டதாம்!',
      'சைக்கிள் ஏரி அருகே ஏன் விழுந்தது? ஏனென்றால் அதற்கு டூ-டையர்டு ஆகிவிட்டதாம்!'
    ],
    te: [
      'ట్రాఫిక్ లైట్ ఎందుకు ఎర్రగా మారింది? అన్ని కార్ల ముందు రంగు మార్చడానికి సిగ్గుపడిందట!',
      'సైకిల్ చెరువు దగ్గర ఎందుకు పడిపోయింది? దానికి టూ-టైర్డ్ అయ్యిందట!'
    ],
    ml: [
      'ട്രാഫിക് ലൈറ്റ് എന്തുകൊണ്ടാണ് ചുവപ്പായത്? ഇത്രയും കാറുകളുടെ മുന്നിൽ നിറം മാറാൻ നാണമായിട്ടാണത്രേ!',
      'സൈക്കിൾ തടാകത്തിനടുത്ത് എന്തുകൊണ്ട് വീണു? അതിന് ടൂ-ടയേർഡ് ആയതുകൊണ്ടാണ്!'
    ]
  };

  const CURATED_NEWS_BY_LANG = {
    en: {
      intro: (dateStr) => `Here is today's PathaMitra voice news bulletin for ${dateStr}.`,
      outro: 'Drive safe. You can tap Read Google News anytime for full articles.',
      label: (idx) => `Headline ${idx + 1}:`,
      stories: [
        'Mysuru Smart Corridor keeps 126 signalized circles synced for smoother Green-Wave driving and bus priority.',
        'India clean mobility and EV charging networks continue expanding across major highway corridors.',
        'Weather and Road Tip: Keep steady 20 to 30 kilometers per hour speed near railway gates on KRS Road and Ashokapuram.',
        'Science and Space Watch: Next-gen satellite navigation and weather models improve regional travel alerts.'
      ]
    },
    kn: {
      intro: (dateStr) => `${dateStr} ರ ಪಥಮಿತ್ರ ಧ್ವನಿ ಸುದ್ದಿ ಮುಖ್ಯಾಂಶಗಳು ಇಲ್ಲಿವೆ.`,
      outro: 'ಸುರಕ್ಷಿತವಾಗಿ ವಾಹನ ಚಲಾಯಿಸಿ. ಪೂರ್ಣ ಸುದ್ದಿಗಾಗಿ ಗೂಗಲ್ ನ್ಯೂಸ್ ಒತ್ತಿರಿ.',
      label: (idx) => `ಮುಖ್ಯಾಂಶ ${idx + 1}:`,
      stories: [
        'ಮೈಸೂರು ಸ್ಮಾರ್ಟ್ ಕಾರಿಡಾರ್ ಸುಗಮ ಗ್ರೀನ್-ವೇವ್ ಸಂಚಾರಕ್ಕಾಗಿ 126 ಸಿಗ್ನಲ್ ವೃತ್ತಗಳನ್ನು ಸಮನ್ವಯಗೊಳಿಸಿದೆ.',
        'ಭಾರತದ ಪ್ರಮುಖ ಹೆದ್ದಾರಿಗಳಲ್ಲಿ ಇವಿ ಚಾರ್ಜಿಂಗ್ ಕೇಂದ್ರಗಳು ಮತ್ತು ಸ್ವಚ್ಛ ಸಾರಿಗೆ ಸೌಲಭ್ಯಗಳು ವೇಗವಾಗಿ ವಿಸ್ತರಿಸುತ್ತಿವೆ.',
        'ಹವಾಮಾನ ಮತ್ತು ರಸ್ತೆ ಸಲಹೆ: ಕೆಆರ್‌ಎಸ್ ರಸ್ತೆ ಹಾಗೂ ಅಶೋಕಪುರಂ ರೈಲ್ವೆ ಗೇಟ್ ಬಳಿ ನಿಧಾನವಾಗಿ ಗಂಟೆಗೆ 20 ರಿಂದ 30 ಕಿಮೀ ವೇಗದಲ್ಲಿ ಚಲಿಸಿ.',
        'ವಿಜ್ಞಾನ ಮತ್ತು ಬಾಹ್ಯಾಕಾಶ: ಹೊಸ ಉಪಗ್ರಹ ಸಂಚರಣೆ ಮತ್ತು ಹವಾಮಾನ ಮಾದರಿಗಳು ಪ್ರಾದೇಶಿಕ ಪ್ರಯಾಣ ಎಚ್ಚರಿಕೆಗಳನ್ನು ಇನ್ನಷ್ಟು ನಿಖರಗೊಳಿಸಿವೆ.'
      ]
    },
    hi: {
      intro: (dateStr) => `${dateStr} के पथामित्र वॉइस समाचार बुलेटिन में आपका स्वागत है।`,
      outro: 'सुरक्षित ड्राइव करें। पूरी खबर पढ़ने के लिए गूगल न्यूज़ पर टैप करें।',
      label: (idx) => `मुख्य समाचार ${idx + 1}:`,
      stories: [
        'मैसूर स्मार्ट कॉरिडोर में सुगम ग्रीन-वेव ड्राइविंग के लिए 126 सिग्नल चौराहे सिंक किए गए हैं।',
        'भारत के प्रमुख राजमार्गों पर ईवी चार्जिंग नेटवर्क और स्वच्छ परिवहन तेजी से बढ़ रहे हैं।',
        'सड़क सुझाव: केआरएस रोड और अशोकपुरम रेलवे फाटक के पास 20 से 30 किलोमीटर प्रति घंटे की गति रखें।',
        'विज्ञान और अंतरिक्ष: नए सैटेलाइट नेविगेशन और मौसम मॉडल यात्रा अलर्ट को और सटीक बना रहे हैं।'
      ]
    },
    ta: {
      intro: (dateStr) => `${dateStr} நாளைய பதாமித்ரா குரல் செய்திச் சுருக்கம் இதோ.`,
      outro: 'பாதுகாப்பாக வாகனம் ஓட்டுங்கள். முழு செய்திகளுக்கு கூகுள் நியூஸ் தட்டவும்.',
      label: (idx) => `தலைப்புச் செய்தி ${idx + 1}:`,
      stories: [
        'மைசூர் ஸ்மார்ட் சாலையில் சீரான பசுமை அலை பயணத்திற்காக 126 சிக்னல் வட்டங்கள் இணைக்கப்பட்டுள்ளன.',
        'இந்திய நெடுஞ்சாலைகளில் மின்சார வாகன சார்ஜிங் நிலையங்கள் வேகமாக விரிவடைகின்றன.',
        'சாலை குறிப்பு: கேஆர்எஸ் சாலை மற்றும் அசோகபுரம் ரயில்வே கேட் அருகே 20 முதல் 30 கிலோமீட்டர் வேகத்தில் செல்லவும்.',
        'அறிவியல் செய்தி: புதிய செயற்கைக்கோள் வழிகாட்டல் அமைப்புகள் பயண எச்சரிக்கைகளை மேம்படுத்துகின்றன.'
      ]
    },
    te: {
      intro: (dateStr) => `${dateStr} నాటి పథమిత్ర వాయిస్ వార్తల బులెటిన్ ఇదిగో.`,
      outro: 'జాగ్రత్తగా డ్రైవ్ చేయండి. పూర్తి వార్తల కోసం గూగుల్ న్యూస్ చూడండి.',
      label: (idx) => `ముఖ్యాంశం ${idx + 1}:`,
      stories: [
        'మైసూరు స్మార్ట్ కారిడార్‌లో సులభమైన గ్రీన్-వేవ్ ప్రయాణం కోసం 126 సిగ్నల్ కూడళ్లు అనుసంధానించబడ్డాయి.',
        'భారతదేశ ప్రధాన రహదారులపై ఈవీ ఛార్జింగ్ నెట్‌వర్క్ వేగంగా విస్తరిస్తోంది.',
        'రహదారి సూచన: కేఆర్ఎస్ రోడ్ మరియు అశోకపురం రైల్వే గేట్ వద్ద గంటకు 20 నుండి 30 కిమీ వేగంతో వెళ్ళండి.',
        'విజ్ఞాన వార్త: కొత్త ఉపగ్రహ నావిగేషన్ మోడల్స్ ప్రయాణ హెచ్చరికలను మరింత మెరుగుపరుస్తున్నాయి.'
      ]
    },
    ml: {
      intro: (dateStr) => `${dateStr}-ലെ പഥമിത്ര വോയ്‌സ് വാർത്താ ബുള്ളറ്റിൻ ഇതാ.`,
      outro: 'സുരക്ഷിതമായി ഡ്രൈവ് ചെയ്യുക. കൂടുതൽ വാർത്തകൾക്കായി ഗൂഗിൾ ന്യൂസ് കാണുക.',
      label: (idx) => `പ്രധാന വാർത്ത ${idx + 1}:`,
      stories: [
        'മൈസൂരു സ്മാർട്ട് കോറിഡോറിൽ സുഗമമായ ഗ്രീൻ-വേവ് യാത്രയ്ക്കായി 126 സിഗ്നൽ സർക്കിളുകൾ ഏകോപിപ്പിച്ചിരിക്കുന്നു.',
        'ഇന്ത്യയിലെ പ്രധാന ഹൈവേകളിൽ ഇലക്ട്രിക് വാഹന ചാർജിംഗ് ശൃംഖല വേഗത്തിൽ വികസിക്കുന്നു.',
        'യാത്രാ നിർദ്ദേശം: കെആർഎസ് റോഡിലും അശോകപുരം റെയിൽവേ ഗേറ്റിന് സമീപവും മണിക്കൂറിൽ 20 മുതൽ 30 കിലോമീറ്റർ വേഗത പാലിക്കുക.',
        'ശാസ്ത്ര വാർത്ത: പുതിയ ഉപഗ്രഹ നാവിഗേഷൻ സംവിധാനങ്ങൾ യാത്രാ മുന്നറിയിപ്പുകൾ കൂടുതൽ കൃത്യമാക്കുന്നു.'
      ]
    }
  };

  const WMO_DESC = {
    0: 'Clear sky ☀️',
    1: 'Mainly clear 🌤️',
    2: 'Partly cloudy ⛅',
    3: 'Overcast clouds ☁️',
    45: 'Light fog / mist 🌫️',
    48: 'Morning mist 🌫️',
    51: 'Light drizzle 🌦️',
    53: 'Moderate drizzle 🌦️',
    61: 'Light rain 🌧️',
    63: 'Moderate rain 🌧️',
    65: 'Heavy rain ⛈️',
    80: 'Passing rain showers 🌦️',
    95: 'Thunderstorm ⛈️'
  };

  function getUserLabel(getSessionFn) {
    try {
      const s = typeof getSessionFn === 'function' ? getSessionFn() : null;
      if (s && s.name) return s.name.split(' ')[0];
      if (s && s.username) return s.username;
      if (s && s.workerId) return s.workerId;
      if (s && s.hospitalName) return `${s.hospitalName} Team`;
    } catch (_) {}
    return 'friend';
  }

  function decodeWeatherAdvice(tempC, code, rainProb) {
    const tips = [];
    if (code >= 51 || rainProb >= 45) {
      tips.push('Wet roads expected — keep gentle braking distance and watch for monsoon waterlogging alerts.');
    } else if (tempC >= 31) {
      tips.push('Warm driving weather — stay hydrated and keep cabin cool.');
    } else {
      tips.push('Comfortable Mysuru road visibility for smooth Green-Wave cruising.');
    }
    return tips.join(' ');
  }

  async function fetchLiveWeather() {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=12.3039&longitude=76.6547&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FKolkata';
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2200);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || !data.current) return null;
      const cur = data.current;
      const d = data.daily || {};
      const desc = WMO_DESC[cur.weather_code] || 'Pleasant skies 🌤️';
      const maxT = d.temperature_2m_max ? d.temperature_2m_max[0] : Math.round(cur.temperature_2m + 3);
      const minT = d.temperature_2m_min ? d.temperature_2m_min[0] : Math.round(cur.temperature_2m - 6);
      const rainProb = d.precipitation_probability_max ? d.precipitation_probability_max[0] : 15;
      return {
        live: true,
        tempC: cur.temperature_2m,
        humidity: cur.relative_humidity_2m,
        windKmh: cur.wind_speed_10m,
        desc,
        minT,
        maxT,
        rainProb
      };
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchLiveNewsHeadlines(topic = '') {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return [];
    const rssTarget = topic
      ? `https://news.google.com/rss/search?q=${encodeURIComponent(topic + ' India')}&hl=en-IN&gl=IN&ceid=IN:en`
      : 'https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en';
    const apiUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssTarget)}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2000);
    try {
      const res = await fetch(apiUrl, { signal: ctrl.signal });
      if (!res.ok) return [];
      const data = await res.json();
      const items = data && Array.isArray(data.items) ? data.items : [];
      return items
        .slice(0, 4)
        .map((item) => {
          const cleanTitle = String(item.title || '').replace(/\s+-\s+[^-]+$/, '').trim();
          return {
            title: cleanTitle || String(item.title || '').trim(),
            link: item.link || 'https://news.google.com'
          };
        })
        .filter((it) => it.title);
    } catch (_) {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchWikiTodayDiscovery() {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const url = `https://en.wikipedia.org/api/rest_v1/feed/onthisday/selected/${mm}/${dd}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2000);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) return null;
      const data = await res.json();
      const picks = data && Array.isArray(data.selected) ? data.selected : [];
      if (!picks.length) return null;
      const ev = picks[Math.floor(Math.random() * Math.min(5, picks.length))];
      const pageUrl = ev.pages && ev.pages[0] && ev.pages[0].content_urls && ev.pages[0].content_urls.desktop
        ? ev.pages[0].content_urls.desktop.page
        : 'https://en.wikipedia.org';
      return { year: ev.year, text: ev.text, url: pageUrl };
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function nextFactForDomain(domainKey) {
    const pool = FACTS_BY_DOMAIN[domainKey] || FACTS_BY_DOMAIN.science;
    const idx = memory.factCursor[domainKey] || 0;
    const fact = pool[idx % pool.length];
    memory.factCursor[domainKey] = (idx + 1) % pool.length;
    memory.lastFactDomain = domainKey;
    memory.lastTopic = 'fact';
    return fact;
  }

  function detectFactDomain(qNorm) {
    if (/\b(space|planet|moon|mars|star|galaxy|nasa|isro|cosmos|universe|black hole|astronomy)\b/.test(qNorm)) return 'space';
    if (/\b(tech|technology|ai|robot|computer|quantum|ev|battery|internet|software|coding)\b/.test(qNorm)) return 'tech';
    if (/\b(history|ancient|king|palace|empire|archaeolog|past|world history)\b/.test(qNorm)) return 'history';
    if (/\b(nature|ocean|sea|animal|bird|tree|forest|wildlife|earth|plant)\b/.test(qNorm)) return 'nature';
    if (/\b(body|brain|heart|human|health|biology|neuro|eye)\b/.test(qNorm)) return 'body';
    if (/\b(mysuru|mysore|karnataka|india|cauvery|chamundi)\b/.test(qNorm)) return 'mysuru';
    if (/\b(math|number|geometry|physics equation|calculate)\b/.test(qNorm)) return 'math';
    if (/\b(science|physics|chemistry|experiment|discovery)\b/.test(qNorm)) return 'science';
    const keys = Object.keys(FACTS_BY_DOMAIN);
    return keys[Math.floor(Math.random() * keys.length)];
  }

  function detectWebsiteRequest(rawQuery, qNorm) {
    // Only treat as website request when user asks to open/launch/visit/browse OR names a domain
    const openMatch = rawQuery.match(/\b(?:open|launch|visit|go\s+to|load|browse)\s+([a-z0-9 .'-]{2,50})/i);
    const domainMatch = rawQuery.match(/\b([a-z0-9-]{2,}\.(?:com|org|in|net|io|co|gov|edu))\b/i);
    if (!openMatch && !domainMatch) return null;

    const targetRaw = (openMatch ? openMatch[1] : domainMatch[1]).replace(/[?!.]+$/, '').trim().toLowerCase();
    for (const site of SITE_DIRECTORY) {
      if (site.keys.some((k) => targetRaw.includes(k))) {
        return { name: site.name, url: site.url };
      }
    }
    if (domainMatch) {
      return { name: domainMatch[1], url: `https://${domainMatch[1].toLowerCase()}` };
    }
    // Check if they said "open <mysuru place>" -> do NOT hijack place lookup unless it clearly says website/site/app
    if (/\b(website|site|app|browser|link|page)\b/i.test(rawQuery)) {
      const cleanedSite = targetRaw.replace(/\b(website|site|app|page)\b/g, '').trim();
      return {
        name: cleanedSite || 'Web Search',
        url: cleanedSite ? `https://www.google.com/search?q=${encodeURIComponent(cleanedSite)}` : 'https://www.google.com'
      };
    }
    return null;
  }

  function detectMusicRequest(rawQuery, qNorm) {
    const spResource = parseSpotifyResource(rawQuery);
    const ytVidId = parseYouTubeVideoId(rawQuery);

    if (/\b(stop|pause|mute|turn off|off|close|end)\b/.test(qNorm)
      && /\b(music|song|songs|spotify|youtube|yt|playlist|track|audio|radio|tune|sound|player|playing)\b/.test(qNorm)) {
      return { action: 'stop' };
    }
    // Standalone "stop" / "pause" / "stop it" stops music immediately when music/YouTube is active
    if (/^(stop|stop it|pause|pause it|turn off|mute music|close music|quiet)$/.test(qNorm)
      && (audioPlaying || musicState.active || memory.lastTopic === 'music')) {
      return { action: 'stop' };
    }
    // Avoid hijacking bare "Open YouTube" / "Open Spotify" website commands
    if (/^(open|launch|visit|go\s+to|load|browse)\s+(youtube|spotify)\s*$/i.test(qNorm)) {
      return null;
    }

    if (!spResource && !ytVidId
      && !/\b(music|song|songs|track|playlist|playlists|liked songs|spotify|lofi|lo-fi|radio|melody|sing|listen|tune|audio)\b/.test(qNorm)
      && !/^(play|pause|stop)\b/.test(qNorm)) {
      return null;
    }
    // Avoid hijacking "start simulation" / "play simulation" or "stop simulation"
    if (/\b(simulation|nav|navigation|route|traffic|signal)\b/.test(qNorm)) return null;

    if (spResource) {
      return {
        action: 'play',
        query: `Spotify ${spResource.kind}`,
        spotifyResource: spResource,
        isPlaylist: spResource.kind === 'playlist',
        prefersSpotify: true,
        prefersYtMusic: false,
        prefersYoutube: false,
        mood: 'calm'
      };
    }

    if (ytVidId) {
      return {
        action: 'play',
        query: 'YouTube Track',
        youtubeVideoId: ytVidId,
        prefersSpotify: false,
        prefersYtMusic: false,
        prefersYoutube: true,
        mood: 'calm'
      };
    }

    const isLikedSongs = /\b(liked songs|my likes|saved tracks|favorite songs)\b/.test(qNorm);
    const isMyPlaylistsList = /\b(my playlists|show playlists|all playlists|spotify library|spotify account playlists)\b/.test(qNorm)
      || /^playlists?$/.test(qNorm);
    const wantsPlaylist = /\bplaylist\b/.test(qNorm) || isLikedSongs || isMyPlaylistsList;

    let songQuery = rawQuery
      .replace(/\b(can you|please|could you|take me to|go to|play|put on|listen to|open|search|find|from my spotify account|from spotify account|on spotify|from spotify|in spotify|on youtube music|on youtube|spotify|playlist|playlists|music|song|songs|for me|some|my|a|the)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const prefersSpotify = /\bspotify\b/.test(qNorm) || wantsPlaylist;
    const prefersYtMusic = /\byoutube\s+music\b/.test(qNorm);
    const prefersYoutube = /\byoutube\b/.test(qNorm);
    const mood = /\b(energetic|happy|party|rock|pop|upbeat|workout)\b/.test(qNorm) ? 'upbeat' : 'calm';

    return {
      action: 'play',
      query: songQuery || (isLikedSongs ? 'Liked Songs' : (isMyPlaylistsList ? 'My Playlists' : 'chill driving mix')),
      isPlaylist: wantsPlaylist,
      isLikedSongs,
      isMyPlaylistsList,
      prefersSpotify,
      prefersYtMusic,
      prefersYoutube,
      mood
    };
  }

  async function handlePersonalQuery(rawQuery, qNorm, ctx = {}) {
    const q = (rawQuery || '').trim();
    const userFirst = getUserLabel(ctx.getSession);
    memory.turnHistory.push({ role: 'user', text: q });
    if (memory.turnHistory.length > 16) memory.turnHistory.shift();

    // 0A. Language Switch ("switch to Kannada", "Kannada mode", "talk in Hindi", "change language to Tamil")
    const switchLangMatch = qNorm.match(/\b(?:switch|change|set|talk|speak|reply|chat)\s+(?:language\s+)?(?:to|in)\s+(english|kannada|kanada|hindi|tamil|telugu|malayalam)\b/)
      || qNorm.match(/^(english|kannada|hindi|tamil|telugu|malayalam)\s+(?:mode|language|menu)?$/);
    if (switchLangMatch) {
      const targetCode = detectLanguageCode(switchLangMatch[1]) || 'en';
      const cfg = setLanguage(targetCode);
      if (typeof document !== 'undefined') applyLanguageUI(document);
      memory.lastTopic = 'language';
      return {
        text: cfg.switchedText,
        speech: cfg.switchedSpeech,
        speechLang: cfg.code,
        skipAutoTranslate: true,
        options: [
          { label: '🔊 Read News Aloud', distText: cfg.nativeName, badgeText: 'News ▶', onSelect: () => ctx.askAgain && ctx.askAgain("Read today's daily news aloud") },
          { label: '🗣️ Travel Phrases', distText: 'Kannada', badgeText: 'Phrases →', onSelect: () => ctx.askAgain && ctx.askAgain('Translate where is the bus stop to Kannada') }
        ]
      };
    }

    // 0B. Local Language Translation ("translate <phrase> to Kannada", "how to say <phrase> in Kannada")
    const translateMatch = q.match(/^(?:can you |please )?(?:translate|say|how do you say|how to say|what is|meaning of)\s+['"]?(.+?)['"]?\s+(?:to|into|in)\s+(kannada|kanada|hindi|tamil|telugu|malayalam|english)\??$/i)
      || q.match(/^(?:in\s+)?(kannada|hindi|tamil|telugu|malayalam)\s*[:,-]\s*(.+)$/i);
    if (translateMatch) {
      const isPrefixForm = /^(kannada|hindi|tamil|telugu|malayalam)$/i.test(translateMatch[1]);
      const phrase = (isPrefixForm ? translateMatch[2] : translateMatch[1]).replace(/[?!]+$/g, '').trim();
      const targetLang = detectLanguageCode(isPrefixForm ? translateMatch[1] : translateMatch[2]) || 'kn';
      const result = await translateText(phrase, targetLang);
      const langCfg = result.lang;
      memory.lastTopic = 'translate';

      if (result.translated) {
        const lines = [
          `🇮🇳 **${langCfg.name} (${langCfg.nativeName}) Translation**`,
          `• English: "${phrase}"`,
          `• ${langCfg.nativeName}: **${result.translated}**`
        ];
        if (result.pronunciation) {
          lines.push(`• Pronunciation: _${result.pronunciation}_`);
        }
        return {
          text: lines.join('\n'),
          speech: result.translated,
          speechLang: langCfg.code,
          skipAutoTranslate: true,
          options: [
            {
              label: `🔊 Speak ${langCfg.name}`,
              distText: langCfg.bcp47,
              badgeText: 'Listen ▶',
              onSelect: () => ctx.speak && ctx.speak(result.translated, langCfg.code)
            },
            {
              label: '🚌 Bus Stop Phrase',
              distText: 'Kannada',
              badgeText: 'Try →',
              onSelect: () => ctx.askAgain && ctx.askAgain('Translate where is the bus stop to Kannada')
            },
            {
              label: '🌐 Google Translate',
              distText: 'Full Text',
              href: `https://translate.google.com/?sl=auto&tl=${langCfg.code}&text=${encodeURIComponent(phrase)}`,
              badgeText: 'Open ↗'
            }
          ]
        };
      }

      const samplePhrases = PHRASEBOOK.slice(0, 4).map((p) => `• "${p.keys[0]}" → **${p[langCfg.code] || p.kn}** (${p[`${langCfg.code}Pron`] || p.knPron})`).join('\n');
      return {
        text: `🇮🇳 I’m offline right now, so live Google Translate isn’t reachable for "${phrase}", ${userFirst}. Here are quick ${langCfg.name} travel phrases:\n${samplePhrases}`,
        speech: `${PHRASEBOOK[0][langCfg.code] || PHRASEBOOK[0].kn}`,
        speechLang: langCfg.code,
        skipAutoTranslate: true,
        options: [
          {
            label: '🌐 Open Google Translate',
            distText: 'Web',
            href: `https://translate.google.com/?sl=auto&tl=${langCfg.code}&text=${encodeURIComponent(phrase)}`,
            badgeText: 'Open ↗'
          }
        ]
      };
    }

    if (/\b(kannada phrase|kannada phrases|learn kannada|local language guide)\b/.test(qNorm)) {
      memory.lastTopic = 'translate';
      const picks = PHRASEBOOK.slice(0, 5);
      const list = picks.map((p) => `• **${p.keys[0]}**: ${p.kn} (_${p.knPron}_)`).join('\n');
      return {
        text: `🇮🇳 **Mysuru Traveler’s Kannada Guide**:\n${list}`,
        speech: picks.slice(0, 3).map((p) => p.kn).join('. '),
        speechLang: 'kn',
        skipAutoTranslate: true,
        options: [
          { label: '🗣️ Switch to Kannada Menu', distText: 'kn-IN', badgeText: 'Switch →', onSelect: () => ctx.askAgain && ctx.askAgain('Switch to Kannada') },
          { label: '🔊 Speak Kannada Greeting', distText: 'kn-IN', badgeText: 'Listen ▶', onSelect: () => ctx.speak && ctx.speak('ನಮಸ್ಕಾರ! ನಿಮಗೆ ಶುಭ ಪ್ರಯಾಣವಾಗಲಿ.', 'kn') }
        ]
      };
    }

    // 1. Follow-ups ("tell me another", "one more", "more facts", "another joke")
    if (/^(another|more|one more|next|tell me another|give me another|again)\b/.test(qNorm)) {
      if (memory.lastTopic === 'joke') {
        const lang = getLanguage();
        const pool = JOKES_BY_LANG[lang] || JOKES_BY_LANG.en;
        const joke = pool[memory.jokeIdx % pool.length];
        memory.jokeIdx++;
        return {
          text: `😄 ${joke}`,
          speech: joke,
          speechLang: lang,
          skipAutoTranslate: true
        };
      }
      if (memory.lastTopic === 'fact' || /\b(fact|discovery)\b/.test(qNorm)) {
        const dom = memory.lastFactDomain || 'science';
        const fact = nextFactForDomain(dom);
        return {
          text: `🤯 ${fact}`,
          speech: fact,
          options: [
            { label: 'Next Fact →', distText: dom.toUpperCase(), onSelect: () => ctx.askAgain && ctx.askAgain(`Another amazing fact in ${dom}`) }
          ]
        };
      }
    }

    // 2. Music Companion (Command-Driven: Spotify Playlists, Playable YouTube Inline Player & Stop Music)
    const musicReq = detectMusicRequest(q, qNorm);
    if (musicReq) {
      memory.lastTopic = 'music';
      if (musicReq.action === 'stop') {
        const stopRes = await stopAllMusicPlayback();
        const details = [];
        if (stopRes.clearedEmbed) details.push('embedded player stopped');
        if (stopRes.closedTab) details.push('external music/YouTube tab closed');
        if (stopRes.stoppedBuiltIn) details.push('built-in audio muted');
        const note = details.length ? ` (${details.join(', ')})` : '';
        return {
          text: `⏹️ Music playback stopped${note}. Traffic light & direction voice alerts remain ON.`,
          speech: 'Music stopped. Traffic signal guidance stays on.',
          options: [
            { label: '🎵 Play Music Again', distText: 'Spotify / YT', badgeText: 'Ask →', onSelect: () => ctx.askAgain && ctx.askAgain('Play relaxing music on Spotify') }
          ]
        };
      }

      const spRes = musicReq.spotifyResource;
      const savedMatch = findSavedPlaylist(musicReq.query);
      const savedSpRes = savedMatch ? parseSpotifyResource(savedMatch.url) : null;

      let spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(musicReq.query)}`;
      let activeLabel = musicReq.query;
      let embedLoaded = false;
      let inlineEmbed = null;

      if (spRes) {
        spotifyUrl = spRes.openUrl;
        mountMusicEmbed(spRes.embedUrl, 'spotify', activeLabel);
        inlineEmbed = { url: spRes.embedUrl, kind: 'spotify' };
        embedLoaded = true;
      } else if (savedMatch) {
        spotifyUrl = savedMatch.url;
        activeLabel = savedMatch.name;
        if (savedSpRes) {
          mountMusicEmbed(savedSpRes.embedUrl, 'spotify', savedMatch.name);
          inlineEmbed = { url: savedSpRes.embedUrl, kind: 'spotify' };
          embedLoaded = true;
        }
      } else if (musicReq.isLikedSongs) {
        spotifyUrl = 'https://open.spotify.com/collection/tracks';
        activeLabel = 'Spotify Liked Songs';
      } else if (musicReq.isMyPlaylistsList) {
        spotifyUrl = 'https://open.spotify.com/collection/playlists';
        activeLabel = 'Your Spotify Playlists';
      } else if (musicReq.isPlaylist) {
        spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(musicReq.query)}/playlists`;
        activeLabel = `Playlist: ${musicReq.query}`;
      }

      const encoded = encodeURIComponent(musicReq.query);
      const ytUrl = musicReq.youtubeVideoId
        ? `https://www.youtube.com/watch?v=${musicReq.youtubeVideoId}`
        : `https://www.youtube.com/results?search_query=${encoded}`;
      const isOnline = typeof navigator === 'undefined' ? true : !!navigator.onLine;

      if (musicReq.youtubeVideoId) {
        const ytEmbed = `https://www.youtube.com/embed/${musicReq.youtubeVideoId}?autoplay=1&enablejsapi=1`;
        mountMusicEmbed(ytEmbed, 'youtube', 'YouTube Player');
        inlineEmbed = { url: ytEmbed, kind: 'youtube' };
        embedLoaded = true;
      } else if (musicReq.prefersYoutube && isOnline) {
        const ytMixId = pickYouTubeEmbedId(musicReq.query, musicReq.mood);
        const ytEmbed = `https://www.youtube.com/embed/${ytMixId}?autoplay=1&enablejsapi=1`;
        mountMusicEmbed(ytEmbed, 'youtube', `YouTube: ${activeLabel}`);
        inlineEmbed = { url: ytEmbed, kind: 'youtube' };
        embedLoaded = true;
      }

      const primaryUrl = musicReq.prefersSpotify ? spotifyUrl : (musicReq.prefersYoutube ? ytUrl : spotifyUrl);
      const primaryName = musicReq.prefersSpotify ? 'Spotify' : (musicReq.prefersYoutube ? 'YouTube' : 'Spotify');

      const startedBuiltIn = !embedLoaded ? startAmbientAudio(musicReq.mood) : false;
      let openedWin = false;
      if (musicReq.prefersSpotify && !embedLoaded) {
        openedWin = openMusicExternalTab(primaryUrl, activeLabel);
      }

      const lines = [
        `🎵 Ready for "${activeLabel}", ${userFirst}!`,
        embedLoaded ? '• Loaded in PathaMitra’s built-in Spotify/YouTube player below ("⏹️ Stop Playing Music" stops it immediately).' : '',
        startedBuiltIn ? '• Built-in soft driving audio is playing now.' : '',
        openedWin ? `• Opened ${primaryName} in a managed tab ("⏹️ Stop Playing Music" closes it cleanly).` : (!embedLoaded ? `• Choose Spotify, YouTube, or Stop Music below:` : '')
      ].filter(Boolean);

      const opts = [
        { label: `🎵 Play on Spotify`, distText: musicReq.isPlaylist ? 'Playlist' : 'Web Player', href: spotifyUrl, musicLink: true, badgeText: 'Open ↗' },
        { label: '▶ Open YouTube Search', distText: musicReq.query.slice(0, 18), href: ytUrl, musicLink: true, badgeText: 'YouTube ↗' },
        { label: '⏹️ Stop Playing Music', distText: 'Keeps Signal Voice ON', badgeText: 'Stop ■', onSelect: () => ctx.stopMusic && ctx.stopMusic() }
      ];

      return {
        text: lines.join('\n'),
        speech: `Playing ${activeLabel}. Say stop music anytime without pausing your traffic signal alerts.`,
        embed: inlineEmbed,
        options: opts
      };
    }

    // 3. Open External Websites (Spotify, YouTube, Wikipedia, Google, News, IRCTC, or ANY URL)
    const siteReq = detectWebsiteRequest(q, qNorm);
    if (siteReq) {
      memory.lastTopic = 'website';
      const isMusicSite = /youtube|spotify|jiosaavn|gaana/i.test(siteReq.name);
      let opened = false;
      if (isMusicSite) {
        opened = openMusicExternalTab(siteReq.url, siteReq.name);
      } else if (typeof window !== 'undefined' && window.open) {
        try {
          const w = window.open(siteReq.url, '_blank', 'noopener,noreferrer');
          opened = !!w;
        } catch (_) {}
      }
      const siteOpts = [
        { label: `🌐 Open ${siteReq.name}`, distText: siteReq.url.replace(/^https?:\/\//, '').split('/')[0], href: siteReq.url, musicLink: isMusicSite, badgeText: 'Open ↗' }
      ];
      if (isMusicSite) {
        siteOpts.push({ label: '⏹️ Stop Playing Music', distText: 'Keeps Signal Voice ON', badgeText: 'Stop ■', onSelect: () => ctx.stopMusic && ctx.stopMusic() });
      }
      return {
        text: opened
          ? `🌐 Opened ${siteReq.name} in a ${isMusicSite ? 'managed music' : 'new browser'} tab! Tap below anytime:`
          : `🌐 Here is ${siteReq.name} ready to open:`,
        speech: `Opening ${siteReq.name}.`,
        options: siteOpts
      };
    }

    // 4. Live Mysuru Weather & Driving Conditions
    if (/\b(weather|temperature|forecast|climate|humidity|will it rain|is it raining|sunny|hot|cold today)\b/.test(qNorm)) {
      memory.lastTopic = 'weather';
      const liveW = await fetchLiveWeather();
      if (liveW) {
        const advice = decodeWeatherAdvice(liveW.tempC, liveW.desc.includes('rain') ? 61 : 1, liveW.rainProb);
        return {
          text: `🌦️ Live Mysuru Weather (${liveW.desc}):\n• Now: ${liveW.tempC}°C · Wind ${liveW.windKmh} km/h · Humidity ${liveW.humidity}%\n• Today: ${liveW.minT}°C – ${liveW.maxT}°C · Rain chance ${liveW.rainProb}%\n• Co-Pilot Tip: ${advice}`,
          speech: `Right now in Mysuru it is ${liveW.tempC} degrees Celsius with ${liveW.desc.replace(/[^\w\s]/g, '')}.`,
          options: [
            { label: '🌤️ Full 10-Day Weather', distText: 'weather.com', href: 'https://weather.com', badgeText: 'Open ↗' },
            { label: '⏹️ Stop Playing Music', distText: 'Spotify / YT / Audio', badgeText: 'Stop ■', onSelect: () => ctx.stopMusic && ctx.stopMusic() }
          ]
        };
      }
      return {
        text: `🌤️ Mysuru Weather Briefing (Seasonal):\n• ~22°C – 29°C · Pleasant mild breeze · Light evening cloud cover possible.\n• Co-Pilot Tip: Watch for shaded tree curves along KRS Rd & Hunsur Rd. Need a coffee stop? Ask "cafes near me"!`,
        speech: 'Mysuru weather is pleasant today around 25 degrees Celsius. Safe driving!',
        options: [
          { label: '🌦️ Check Online Forecast', distText: 'Google Weather', href: 'https://www.google.com/search?q=Mysuru+weather', badgeText: 'Open ↗' },
          { label: '⏹️ Stop Playing Music', distText: 'Spotify / YT / Audio', badgeText: 'Stop ■', onSelect: () => ctx.stopMusic && ctx.stopMusic() }
        ]
      };
    }

    // 5. Daily Updates & Spoken Voice News Bulletin (Full Respect-Language Read-Aloud)
    if (/\b(news|daily update|daily updates|headlines|today update|whats happening|what is happening|briefing|current affairs|read news)\b/.test(qNorm)) {
      memory.lastTopic = 'news';
      const activeLang = getLanguage();
      const langCfg = LANGUAGES[activeLang] || LANGUAGES.en;
      const dateStr = new Date().toLocaleDateString(langCfg.bcp47 || 'en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
      const topicMatch = qNorm.match(/\b(mysuru|mysore|karnataka|india|tech|technology|science|sports|cricket|business|world|weather)\b/);
      const topic = topicMatch ? topicMatch[1] : '';

      const [liveItems, wikiEvent] = await Promise.all([
        fetchLiveNewsHeadlines(topic),
        fetchWikiTodayDiscovery()
      ]);

      const newsTpl = CURATED_NEWS_BY_LANG[activeLang] || CURATED_NEWS_BY_LANG.en;
      const curatedEn = CURATED_NEWS_BY_LANG.en.stories;
      const curatedHeadlines = newsTpl.stories.map((st, idx) => ({
        title: st,
        enTitle: curatedEn[idx] || st,
        link: idx === 0
          ? 'https://news.google.com/search?q=Mysuru+Karnataka&hl=en-IN&gl=IN&ceid=IN:en'
          : 'https://news.google.com/?hl=en-IN&gl=IN&ceid=IN:en'
      }));

      let headlines = curatedHeadlines;
      if (liveItems.length >= 2) {
        if (activeLang === 'en') {
          headlines = liveItems.slice(0, 4).map((it) => ({ title: it.title, enTitle: it.title, link: it.link }));
        } else {
          // Translate each live headline to the active Indian language; fall back to native localized story if offline/blocked
          const translatedLive = await Promise.all(
            liveItems.slice(0, 4).map(async (it, idx) => {
              const tr = await fetchGoogleTranslate(it.title, activeLang);
              return {
                title: tr || newsTpl.stories[idx % newsTpl.stories.length],
                enTitle: it.title,
                link: it.link
              };
            })
          );
          headlines = translatedLive;
        }
      } else if (liveItems.length === 1) {
        const firstTr = activeLang === 'en' ? liveItems[0].title : ((await fetchGoogleTranslate(liveItems[0].title, activeLang)) || newsTpl.stories[0]);
        headlines = [
          { title: firstTr, enTitle: liveItems[0].title, link: liveItems[0].link },
          ...curatedHeadlines.slice(1, 4)
        ];
      }

      memory.lastNewsHeadlines = headlines;
      const newsHref = topic
        ? `https://news.google.com/search?q=${encodeURIComponent(topic)}&hl=en-IN&gl=IN&ceid=IN:en`
        : 'https://news.google.com/?hl=en-IN&gl=IN&ceid=IN:en';

      const displayLines = [`📰 **Voice News Bulletin (${dateStr} · ${langCfg.nativeName})**`];
      const spokenParts = [newsTpl.intro(dateStr)];
      const enSpokenParts = [CURATED_NEWS_BY_LANG.en.intro(dateStr)];

      headlines.forEach((h, idx) => {
        displayLines.push(`• **${idx + 1}.** ${h.title}`);
        spokenParts.push(`${newsTpl.label(idx)} ${h.title}`);
        enSpokenParts.push(`Headline ${idx + 1}: ${h.enTitle || h.title}`);
      });
      spokenParts.push(newsTpl.outro);
      enSpokenParts.push(CURATED_NEWS_BY_LANG.en.outro);

      const spokenBulletin = spokenParts.join(' ');
      const enFallbackSpeech = enSpokenParts.join(' ');
      const topStory = headlines[0];

      const replyObj = {
        text: displayLines.join('\n'),
        speech: spokenBulletin,
        fallbackSpeech: enFallbackSpeech,
        speechLang: activeLang,
        skipAutoTranslate: true,
        options: [
          {
            label: '🔊 Read News Aloud',
            distText: langCfg.nativeName,
            badgeText: 'Speak ▶',
            onSelect: () => ctx.speak && ctx.speak(replyObj.speech, activeLang, replyObj.fallbackSpeech)
          },
          {
            label: '⏹️ Stop Voice',
            distText: 'Mute Voice',
            badgeText: 'Stop ■',
            onSelect: () => ctx.stopSpeech && ctx.stopSpeech()
          },
          {
            label: '📰 Read Google News',
            distText: liveItems.length ? 'Live Headlines' : 'Web News',
            href: (topStory && topStory.link) || newsHref,
            badgeText: 'News ↗'
          },
          wikiEvent
            ? { label: '📖 History Discovery', distText: `Year ${wikiEvent.year}`, href: wikiEvent.url, badgeText: 'Wiki ↗' }
            : { label: '🤯 Science Discovery', distText: 'Explore', badgeText: 'Fact →', onSelect: () => ctx.askAgain && ctx.askAgain("Today's science discovery") }
        ]
      };

      return replyObj;
    }

    // 6. Amazing Facts & Today's Discoveries in ANY Domain
    if (/\b(fact|facts|amazing|discovery|discoveries|trivia|did you know|interesting|science|space|astronomy|history)\b/.test(qNorm)
      && !/\b(where|near me|hospital|restaurant|route|bus|signal)\b/.test(qNorm)) {
      const domain = detectFactDomain(qNorm);
      const fact = nextFactForDomain(domain);
      const wikiEv = /\b(today|discovery|discoveries|history)\b/.test(qNorm) ? await fetchWikiTodayDiscovery() : null;
      const msg = wikiEv
        ? `🤯 ${fact}\n\n📅 Today’s Historical Spotlight (${wikiEv.year}): ${wikiEv.text}`
        : `🤯 ${fact}`;
      return {
        text: msg,
        speech: fact,
        options: [
          { label: `🤯 Another ${domain} fact`, distText: 'Instant', badgeText: 'Next →', onSelect: () => ctx.askAgain && ctx.askAgain(`Another amazing fact about ${domain}`) },
          { label: '🚀 Space Discovery', distText: 'Domain', badgeText: 'Ask →', onSelect: () => ctx.askAgain && ctx.askAgain('Amazing space discovery fact') }
        ]
      };
    }

    // 7. Feelings, Stress, Tiredness & Emotional Companion Check-In
    const moodMatch = qNorm.match(/\b(sad|down|upset|lonely|depressed|heartbroken|crying|stress|stressed|anxious|anxiety|worried|nervous|overwhelmed|tired|sleepy|exhausted|fatigue|angry|mad|frustrated|annoyed|stuck in traffic|bored|happy|excited|awesome|great day|feeling good)\b/);
    if (moodMatch || /\b(i feel|i am feeling|feeling|my mood|cheer me up|motivate)\b/.test(qNorm)) {
      const word = moodMatch ? moodMatch[1] : 'neutral';
      memory.lastMood = word;
      memory.lastTopic = 'feelings';

      if (/\b(tired|sleepy|exhausted|fatigue)\b/.test(qNorm)) {
        return {
          text: `💛 Hey ${userFirst}, driving while tired is risky — your safety comes first. Pull over for 5 minutes if you feel drowsy, splash cool water, or grab a warm coffee nearby. Want me to find nearby cafes or play upbeat music?`,
          speech: `Please stay safe, ${userFirst}. Take a short break or grab coffee nearby if you feel sleepy.`,
          options: [
            { label: '☕ Find Cafes Near Me', distText: 'Refresh', badgeText: 'Find →', onSelect: () => ctx.askAgain && ctx.askAgain('cafes near me') },
            { label: '🎵 Play Upbeat Music', distText: 'Energize', badgeText: 'Play ▶', onSelect: () => ctx.askAgain && ctx.askAgain('play energetic upbeat music') }
          ]
        };
      }
      if (/\b(stress|stressed|anxious|anxiety|worried|nervous|overwhelmed|sad|down|upset|lonely|depressed|angry|mad|frustrated|annoyed|stuck in traffic)\b/.test(qNorm)) {
        return {
          text: `💙 I hear you, ${userFirst}. Take one slow breath — in for 4 seconds, out for 6. Traffic and tough days pass, and you don’t have to rush this moment.\nWant calming music, a light joke, or a nearby scenic spot / cafe break?`,
          speech: `I hear you, ${userFirst}. Take a slow calming breath. Let me know if you want relaxing music or a quick joke.`,
          options: [
            { label: '🎶 Play Calm Lo-Fi Audio', distText: 'Relaxing', badgeText: 'Play ▶', onSelect: () => ctx.askAgain && ctx.askAgain('play relaxing calm music') },
            { label: '😄 Tell Me a Joke', distText: 'Smile', badgeText: 'Laugh →', onSelect: () => ctx.askAgain && ctx.askAgain('tell me a joke') },
            { label: '☕ Find Nearby Cafe', distText: 'Break', badgeText: 'Find →', onSelect: () => ctx.askAgain && ctx.askAgain('restaurants near me') }
          ]
        };
      }
      if (/\b(happy|excited|awesome|great day|feeling good)\b/.test(qNorm)) {
        return {
          text: `🌟 Love that energy, ${userFirst}! Nothing beats a great mood on open Mysuru roads. Want upbeat music or an amazing discovery fact to celebrate the ride?`,
          speech: `Glad to hear you are feeling great, ${userFirst}! Enjoy the drive!`,
          options: [
            { label: '🎵 Play Happy Music', distText: 'Spotify', href: 'https://open.spotify.com/search/happy%20driving%20hits', badgeText: 'Open ↗' },
            { label: '🤯 Share an Amazing Fact', distText: 'Trivia', badgeText: 'Fact →', onSelect: () => ctx.askAgain && ctx.askAgain('tell me an amazing fact') }
          ]
        };
      }
      return `💬 Always here to listen, ${userFirst}. Tell me what’s on your mind — whether you want to vent about traffic, hear music, check weather, or explore Mysuru.`;
    }

    // 8. Jokes, Driving Companion Greetings, Persona & ChatGPT-like Small Talk
    if (/\b(joke|funny|make me laugh|laugh|humor|bored)\b/.test(qNorm)) {
      memory.lastTopic = 'joke';
      const activeLang = getLanguage();
      const langPool = JOKES_BY_LANG[activeLang] || JOKES_BY_LANG.en;
      const joke = langPool[memory.jokeIdx % langPool.length];
      const enJoke = JOKES[memory.jokeIdx % JOKES.length];
      memory.jokeIdx++;
      return {
        text: `😄 ${joke}`,
        speech: joke,
        fallbackSpeech: enJoke,
        speechLang: activeLang,
        skipAutoTranslate: true,
        options: [
          { label: '🔊 Read Joke Aloud', distText: (LANGUAGES[activeLang] || LANGUAGES.en).nativeName, badgeText: 'Speak ▶', onSelect: () => ctx.speak && ctx.speak(joke, activeLang, enJoke) },
          { label: '😂 Another Joke', distText: 'Fun', badgeText: 'Next →', onSelect: () => ctx.askAgain && ctx.askAgain('tell me another joke') },
          { label: '🤯 Amazing Fact', distText: 'Discovery', badgeText: 'Fact →', onSelect: () => ctx.askAgain && ctx.askAgain('tell me an amazing space fact') }
        ]
      };
    }

    if (/\b(how are you|who are you|what is your name|whats your name|what s your name|are you alive|good morning|good afternoon|good evening|good night|thank|thanks)\b/.test(qNorm)) {
      if (/\bthank/.test(qNorm)) {
        return `You’re very welcome, ${userFirst}! Always riding right beside you on PathaMitra. Ask for routes, music, weather, news, or anything on your mind.`;
      }
      if (/\bgood morning\b/.test(qNorm)) {
        return `☀️ Good morning, ${userFirst}! Ready for a smooth Green-Wave commute? Ask me for weather, daily news, directions, or music to start your day!`;
      }
      if (/\bgood (evening|night)\b/.test(qNorm)) {
        return `🌙 Good evening, ${userFirst}! Stay sharp on evening roads — want calming driving music, live weather, or directions home?`;
      }
      return `I’m **PathaMitra AI**, your personal driving companion! 🛵 I know your Mysuru routes, bus numbers, traffic signals, weather, daily updates, amazing discoveries, Spotify/YouTube links — and I’m always here to chat about your day or mood, ${userFirst}.`;
    }

    return null;
  }

  function buildConversationalFallback(rawQuery, ctx = {}) {
    const userFirst = getUserLabel(ctx.getSession);
    const q = (rawQuery || '').trim();
    const qClean = q.replace(/[?!.]+$/g, '').trim();
    const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(qClean)}`;
    const wikiUrl = `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(qClean)}`;

    return {
      text: `💬 I’m thinking along with you, ${userFirst}: "${qClean}"\nI can help with routes, bus timings, live Mysuru weather, daily news, amazing facts, feelings check-ins, playing music, or opening any website! If you want live web results on "${qClean}", tap below:`,
      speech: `Here are quick web links and options for ${qClean}. You can also ask me for weather, music, facts, or directions.`,
      options: [
        { label: `🔍 Search "${qClean.slice(0, 22)}" on Google`, distText: 'Web', href: googleUrl, badgeText: 'Search ↗' },
        { label: `📖 Look up on Wikipedia`, distText: 'Encyclopedia', href: wikiUrl, badgeText: 'Wiki ↗' },
        { label: '🤯 Share a Surprise Fact', distText: 'Discovery', badgeText: 'Fact →', onSelect: () => ctx.askAgain && ctx.askAgain('tell me an amazing discovery fact') }
      ]
    };
  }

  return {
    handlePersonalQuery,
    buildConversationalFallback,
    startAmbientAudio,
    stopAmbientAudio,
    toggleAmbientAudio,
    isAudioPlaying: () => audioPlaying,
    isMusicActive: () => audioPlaying || musicState.active,
    stopAllMusicPlayback,
    openMusicExternalTab,
    mountMusicEmbed,
    setMusicUiListener,
    parseSpotifyResource,
    parseYouTubeVideoId,
    savePlaylistEntry,
    getSavedPlaylists,
    FACTS_BY_DOMAIN,
    JOKES_BY_LANG,
    CURATED_NEWS_BY_LANG,
    LANGUAGES,
    PHRASEBOOK,
    getLanguage,
    setLanguage,
    applyLanguageUI,
    translateText,
    translateReplyForActiveLanguage,
    cleanSpeechText,
    speakWithVoiceMakeover,
    stopVoiceMakeover,
    fetchLiveNewsHeadlines
  };
})();
