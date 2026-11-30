import type { CaseType, LanguageCode } from "./types.js";

export interface SampleUtterance {
  label: string;
  text: string;
}

export interface ReplyTemplate {
  id: string;
  label: string;
  en: string;
  mr: string;
  hi: string;
  gu: string;
}

export const DOCTOR_REPLY_TEMPLATES: ReplyTemplate[] = [
  {
    id: "opd",
    label: "OPD Visit Today",
    en: "Please visit the hospital OPD today for a physical check-up so we can examine your symptoms safely.",
    mr: "कृपया आज सुरक्षित तपासणीसाठी हॉस्पिटलच्या बाह्यरुग्ण विभागात (ओपीडी) भेट द्या.",
    hi: "कृपया सुरक्षित जांच के लिए आज अस्पताल की ओपीडी में आकर दिखाएं।",
    gu: "કૃપા કરીને આજે સુરક્ષित તપાસ માટે હોસ્પિટલની ઓપીડીમાં મુલાકાત લો.",
  },
  {
    id: "monitor",
    label: "Continue & Monitor",
    en: "Continue your prescribed medicines after meals, stay well hydrated, and log your temperature again in 4 hours.",
    mr: "जेवणानंतर ठरलेली औषधे सुरू ठेवा, भरपूर पाणी प्या आणि ४ तासांनी पुन्हा तापमान नोंदवा.",
    hi: "भोजन के बाद अपनी निर्धारित दवाइयां जारी रखें, पर्याप्त पानी पिएं और ४ घंटे में फिर से तापमान दर्ज करें।",
    gu: "જમ્યા પછી નિર્ધારિત દવાઓ ચાલુ રાખો, પૂરતું પાણી પીઓ અને ૪ કલાક પછી ફરીથી તાપમાન નોંધો.",
  },
  {
    id: "photo",
    label: "Request Clear Photo",
    en: "Please keep the wound dressing dry and share a clear daylight photo of the stitches or swelling in your next check-in.",
    mr: "कृपया जखमेची पट्टी कोरडी ठेवा आणि पुढच्या तपासणीत दिवसाच्या प्रकाशात टाके किंवा सूजेचा स्पष्ट फोटो पाठवा.",
    hi: "कृपया घाव की पट्टी सूखी रखें और अगली जांच में दिन की रोशनी में टांकों या सूजन की साफ फोटो भेजें।",
    gu: "કૃપા કરીને ઘાની પટ્ટી સૂકી રાખો અને આગામી તપાસમાં દિવસના પ્રકાશમાં ટાંકા અથવા સોજાનો સ્પષ્ટ ફોટો મોકલો.",
  },
  {
    id: "emergency",
    label: "Emergency ER",
    en: "URGENT: Please go to the nearest Emergency Room immediately or call 108 for urgent evaluation.",
    mr: "तातडीचे: कृपया ताबडतोब जवळच्या इमर्जन्सी विभागात जा किंवा १०८ वर कॉल करा.",
    hi: "आपातकालीन: कृपया तुरंत नजदीकी इमरजेंसी विभाग में जाएं या १०८ पर कॉल करें।",
    gu: "તાત્કાલિક: કૃપા કરીને તરત જ નજીકના ઇમરજન્સી વિભાગમાં જાઓ અથવા ૧૦૮ પર કૉલ કરો.",
  },
];

export interface LanguageConfig {
  code: LanguageCode;
  name: string;
  nativeName: string;
  ttsVoice: string;
  speechLang: string;
  greeting: string;
  dictionaryTerms: string[];
  redFlagKeywords: {
    chestPain: string[];
    severeBreathlessness: string[];
    heavyBleeding: string[];
  };
  sampleUtterances: SampleUtterance[];
  caseNames: Record<string, string>;
  symptomTagLabels: Record<string, string>;
  prompts: {
    helloGreetingPrefix: string;
    tapMicToStart: string;
    listeningNow: string;
    speakingNow: string;
    processingNow: string;
    confirmingNow: string;
    sentSuccess: string;
    caseTypeLabels: Record<CaseType, string>;
    dayLabel: string;
    pinLabel: string;
    switchCaseTitle: string;
    activeCaseLabel: string;
    latestReplyLabel: string;
    tabCheckIn: string;
    tabReplies: string;
    tabSettings: string;
    noiseWarning: string;
    noiseSpeakPrompt: string;
    silenceWarning: string;
    silenceSpeakPrompt: string;
    silenceReturnedIdle: string;
    micBlockedTitle: string;
    micBlockedInstructions: string;
    misheardPrompt: string;
    misheardFallbackTyping: string;
    needsHumanReviewBadge: string;
    followUpFeverQuestion: string;
    followUpBreathingQuestion: string;
    photoOfferTitle: string;
    photoOfferSubtitle: string;
    confirmReadbackPrefix: string;
    reRecordLimitReached: string;
    reRecordsRemaining: string;
    redFlagBannerTitle: string;
    redFlagUrgentInstruction: string;
    offlineQueuedBadge: string;
    doctorReplyTitle: string;
    noReplyYet: string;
    noRepliesEmptyTitle: string;
    noRepliesEmptyBody: string;
    originalLabel: string;
    statusStepSent: string;
    statusStepSeen: string;
    statusStepReplied: string;
    safetyDisclaimer: string;
    typeSymptomsPlaceholder: string;
    speechUnsupportedFallback: string;
    transcriptCardTitle: string;
    summaryCardTitle: string;
    selectCaseLabel: string;
    settingsTitle: string;
    settingsLanguage: string;
    settingsTextSize: string;
    settingsTextNormal: string;
    settingsTextLarge: string;
    settingsTextXLarge: string;
    settingsVoiceSpeed: string;
    settingsSound: string;
    settingsSoundOn: string;
    settingsSoundOff: string;
    settingsSystemStatus: string;
    settingsLogOut: string;
    fallbackToastSpeech: string;
    fallbackToastSummary: string;
    emergencyNumber: string;
    callEmergencyBtn: string;
  };
  buttonLabels: {
    speakNow: string;
    done: string;
    yes: string;
    no: string;
    noSayAgain: string;
    confirmAndSend: string;
    reRecord: string;
    skipPhoto: string;
    takePhoto: string;
    play: string;
    replay: string;
    retryMic: string;
    submitTyped: string;
    newCheckIn: string;
    close: string;
  };
}

const ENGLISH_CODE_MIX_TERMS = [
  "fever",
  "stitches",
  "swelling",
  "rash",
  "BP",
  "sugar",
  "inhaler",
  "nebulizer",
  "tablet",
  "pain",
  "wound",
  "discharge",
  "dressing",
  "cough",
  "breathing",
  "chest pain",
  "bleeding",
  "vomiting",
  "dizziness",
  "temperature",
  "paracetamol",
  "antibiotic",
  "OPD",
  "oxygen",
];

export const LANGUAGES: Record<LanguageCode, LanguageConfig> = {
  mr: {
    code: "mr",
    name: "Marathi",
    nativeName: "मराठी",
    ttsVoice: "mr-IN",
    speechLang: "mr-IN",
    greeting: "नमस्कार! आज तुम्हाला कसे वाटत आहे? तुमची लक्षणे आरामात सांगा.",
    dictionaryTerms: [
      ...ENGLISH_CODE_MIX_TERMS,
      "ताप",
      "खोकला",
      "दम लागणे",
      "टाके",
      "सूज",
      "जखम",
      "छातीत दुखणे",
      "रक्तस्त्राव",
      "चक्कर",
      "मळमळ",
      "पुरळ",
      "दुखतंय",
      "श्वास",
    ],
    redFlagKeywords: {
      chestPain: ["छातीत दुख", "छातीत वेदना", "छाती दुख", "chest pain", "chhatit dukh"],
      severeBreathlessness: [
        "श्वास घेता येत नाही",
        "खूप दम लागतोय",
        "दम कोंडतोय",
        "श्वास लागत नाही",
        "severe breathlessness",
        "cannot breathe",
      ],
      heavyBleeding: [
        "जास्त रक्तस्त्राव",
        "खूप रक्त येतंय",
        "रक्त थांबत नाही",
        "heavy bleeding",
        "lot of bleeding",
      ],
    },
    sampleUtterances: [
      {
        label: "टाके आणि सूज",
        text: "कालपासून गुडघ्याच्या stitches जवळ सूज आणि हलका ताप आहे, थोडं दुखतंय.",
      },
      {
        label: "ताप आणि खोकला",
        text: "दोन दिवसांपासून 101 fever आहे, खोकला आणि अंगदुखी जाणवते, paracetamol घेतली.",
      },
      {
        label: "छातीत दुखणे",
        text: "आता अचानक छातीत दुखतंय आणि श्वास घेता येत नाही.",
      },
    ],
    caseNames: {
      "case-1": "गुडघा शस्त्रक्रिया",
      "case-2": "व्हायरल ताप व श्वसन देखरेख",
      "case-3": "हृदयविकार दैनिक तपासणी",
      "case-4": "अपेंडिक्स शस्त्रक्रिया",
    },
    symptomTagLabels: {
      fever: "ताप",
      cough: "खोकला",
      "breathing trouble": "श्वास त्रास",
      swelling: "सूज",
      stitches: "टाके",
      rash: "पुरळ",
      wound: "जखम",
      pain: "दुखणे",
      dizziness: "चक्कर",
      nausea: "मळमळ",
      BP: "रक्तदाब",
      sugar: "साखर",
      "chest pain": "छातीत दुखणे",
      "severe breathlessness": "तीव्र दम",
      "heavy bleeding": "जास्त रक्तस्त्राव",
      "general symptom": "सामान्य लक्षण",
      "red flag": "तातडीचे लक्षण",
    },
    prompts: {
      helloGreetingPrefix: "नमस्कार,",
      tapMicToStart: "बोलण्यासाठी गोल बटण दाबा",
      listeningNow: "ऐकत आहे... आरामात बोला",
      speakingNow: "वाचन सुरू आहे...",
      processingNow: "तुमची लक्षणे समजून घेत आहे...",
      confirmingNow: "कृपया तपासा आणि पाठवा",
      sentSuccess: "डॉक्टरांकडे नोंद पोहोचली आहे!",
      caseTypeLabels: {
        post_op: "शस्त्रक्रियेनंतर",
        disease: "आजार देखरेख",
        daily_checkin: "दैनिक तपासणी",
      },
      dayLabel: "दिवस",
      pinLabel: "पिन",
      switchCaseTitle: "तुमची केस निवडा",
      activeCaseLabel: "सध्याची केस",
      latestReplyLabel: "डॉक्टरांचा ताजा सल्ला",
      tabCheckIn: "तपासणी",
      tabReplies: "उत्तरे",
      tabSettings: "सेटिंग्ज",
      noiseWarning: "आसपास खूप आवाज आहे किंवा आवाज स्पष्ट ऐकू आला नाही.",
      noiseSpeakPrompt: "कृपया शांत जागी जा आणि पुन्हा प्रयत्न करा.",
      silenceWarning: "तुम्ही अजून बोलत आहात का? कृपया आता बोला.",
      silenceSpeakPrompt: "तुम्ही तिथे आहात का? कृपया तुमची लक्षणे सांगा.",
      silenceReturnedIdle: "वेळ संपली, मागील उत्तरे सुरक्षित आहेत.",
      micBlockedTitle: "मायक्रोफोन परवानगी बंद आहे",
      micBlockedInstructions:
        "ब्राउझरच्या अ‍ॅड्रेस बारमधील लॉक चिन्हावर टॅप करून मायक्रोफोनला परवानगी द्या आणि पुन्हा प्रयत्न करा.",
      misheardPrompt: "मला असे समजले:",
      misheardFallbackTyping:
        "दोन वेळा नीट ऐकू आले नाही. कृपया खाली टाईप करा — डॉक्टर ते तपासतील.",
      needsHumanReviewBadge: "डॉक्टर तपासणी आवश्यक",
      followUpFeverQuestion: "तुम्हाला १००°F पेक्षा जास्त ताप आहे का?",
      followUpBreathingQuestion: "तुम्हाला श्वास घ्यायला त्रास होत आहे का?",
      photoOfferTitle: "जखम, सूज किंवा टाक्यांचा फोटो जोडायचा का?",
      photoOfferSubtitle: "डॉक्टरांना पाहण्यासाठी पर्यायी फोटो.",
      confirmReadbackPrefix: "तुमचा सारांश असा आहे:",
      reRecordLimitReached: "कमाल ३ वेळा पुन्हा रेकॉर्ड पूर्ण झाले आहेत.",
      reRecordsRemaining: "उरलेल्या संधी",
      redFlagBannerTitle: "तातडीची चेतावणी",
      redFlagUrgentInstruction:
        "हा गंभीर त्रास असू शकतो! कृपया तात्काळ १०८ वर कॉल करा किंवा जवळच्या इमर्जन्सी हॉस्पिटलमध्ये जा. डॉक्टरांना तातडीने कळवले आहे.",
      offlineQueuedBadge: "जतन केले, नेटवर्क आल्यावर पाठवले जाईल",
      doctorReplyTitle: "डॉक्टरांचा सल्ला",
      noReplyYet: "डॉक्टरांचे उत्तर येण्याची प्रतीक्षा आहे...",
      noRepliesEmptyTitle: "अजून डॉक्टरांचे उत्तर आलेले नाही",
      noRepliesEmptyBody: "तुम्ही पाठवलेली नोंद डॉक्टर तपासल्यावर त्यांचा सल्ला येथे दिसेल.",
      originalLabel: "मूळ मजकूर",
      statusStepSent: "पाठवले",
      statusStepSeen: "पाहिले",
      statusStepReplied: "उत्तर आले",
      safetyDisclaimer:
        "VaaniCare निदान किंवा औषध सल्ला देत नाही. सर्व वैद्यकीय सल्ला फक्त तुमच्या डॉक्टरांकडून येतो.",
      typeSymptomsPlaceholder: "येथे तुमची लक्षणे लिहा...",
      speechUnsupportedFallback: "खालीलपैकी एक निवडा किंवा तुमची लक्षणे लिहा:",
      transcriptCardTitle: "तुमचे बोलणे",
      summaryCardTitle: "सारांश",
      selectCaseLabel: "केस बदला",
      settingsTitle: "सेटिंग्ज",
      settingsLanguage: "भाषा निवडा",
      settingsTextSize: "अक्षरांचा आकार",
      settingsTextNormal: "सामान्य",
      settingsTextLarge: "मोठे",
      settingsTextXLarge: "खूप मोठे",
      settingsVoiceSpeed: "आवाजाचा वेग",
      settingsSound: "आवाज आणि घंटा",
      settingsSoundOn: "चालू",
      settingsSoundOff: "बंद",
      settingsSystemStatus: "सिस्टम स्थिती",
      settingsLogOut: "बाहेर पडा (लॉग आऊट)",
      fallbackToastSpeech: "ब्राउझर आवाज ओळख मोड सुरू आहे.",
      fallbackToastSummary: "ऑफलाइन शब्द-आधारित सारांश वापरला आहे.",
      emergencyNumber: "१०८",
      callEmergencyBtn: "१०८ इमर्जन्सी कॉल करा",
    },
    buttonLabels: {
      speakNow: "बोला",
      done: "पूर्ण झाले",
      yes: "होय",
      no: "नाही",
      noSayAgain: "नाही, पुन्हा सांगा",
      confirmAndSend: "डॉक्टरांना पाठवा",
      reRecord: "पुन्हा रेकॉर्ड करा",
      skipPhoto: "वगळा",
      takePhoto: "फोटो काढा",
      play: "ऐका",
      replay: "पुन्हा ऐका",
      retryMic: "पुन्हा प्रयत्न करा",
      submitTyped: "पाठवा",
      newCheckIn: "नवीन तपासणी",
      close: "बंद करा",
    },
  },
  hi: {
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    ttsVoice: "hi-IN",
    speechLang: "hi-IN",
    greeting: "नमस्ते! आज आपको कैसा लग रहा है? अपने लक्षण आराम से बताइए।",
    dictionaryTerms: [
      ...ENGLISH_CODE_MIX_TERMS,
      "बुखार",
      "खांसी",
      "सांस फूलना",
      "टांके",
      "सूजन",
      "घाव",
      "सीने में दर्द",
      "खून बहना",
      "चक्कर",
      "उल्टी",
      "दाने",
      "दर्द",
      "सांस",
    ],
    redFlagKeywords: {
      chestPain: ["सीने में दर्द", "छाती में दर्द", "दिल में दर्द", "chest pain", "seene me dard"],
      severeBreathlessness: [
        "सांस नहीं आ रही",
        "सांस लेने में बहुत तकलीफ",
        "दम घुट रहा",
        "बहुत सांस फूल रही",
        "severe breathlessness",
        "cannot breathe",
      ],
      heavyBleeding: [
        "बहुत खून बह रहा",
        "तेज खून",
        "खून रुक नहीं रहा",
        "भारी रक्तस्राव",
        "heavy bleeding",
      ],
    },
    sampleUtterances: [
      {
        label: "टांके और सूजन",
        text: "कल से घुटने के stitches के पास सूजन और हल्का दर्द है, थोड़ा fever भी लग रहा है।",
      },
      {
        label: "बुखार और खांसी",
        text: "दो दिन से 101 fever और खांसी है, inhaler लेने के बाद भी थकान है।",
      },
      {
        label: "सीने में दर्द",
        text: "अभी अचानक सीने में दर्द हो रहा है और सांस नहीं आ रही।",
      },
    ],
    caseNames: {
      "case-1": "घुटना प्रत्यारोपण",
      "case-2": "वायरल बुखार और श्वसन निगरानी",
      "case-3": "हृदय दैनिक जांच",
      "case-4": "अपेंडिक्स ऑपरेशन",
    },
    symptomTagLabels: {
      fever: "बुखार",
      cough: "खांसी",
      "breathing trouble": "सांस की तकलीफ",
      swelling: "सूजन",
      stitches: "टांके",
      rash: "दाने",
      wound: "घाव",
      pain: "दर्द",
      dizziness: "चक्कर",
      nausea: "उल्टी",
      BP: "रक्तचाप",
      sugar: "शुगर",
      "chest pain": "सीने में दर्द",
      "severe breathlessness": "गंभीर सांस फूलना",
      "heavy bleeding": "तेज रक्तस्राव",
      "general symptom": "सामान्य लक्षण",
      "red flag": "आपातकालीन लक्षण",
    },
    prompts: {
      helloGreetingPrefix: "नमस्ते,",
      tapMicToStart: "बोलने के लिए गोल बटन दबाएं",
      listeningNow: "सुन रहे हैं... आराम से बोलें",
      speakingNow: "पढ़कर सुना रहे हैं...",
      processingNow: "आपके लक्षण समझ रहे हैं...",
      confirmingNow: "कृपया जांचें और भेजें",
      sentSuccess: "डॉक्टर को रिपोर्ट भेज दी गई है!",
      caseTypeLabels: {
        post_op: "ऑपरेशन के बाद",
        disease: "बीमारी निगरानी",
        daily_checkin: "दैनिक जांच",
      },
      dayLabel: "दिन",
      pinLabel: "पिन",
      switchCaseTitle: "अपना केस चुनें",
      activeCaseLabel: "सक्रिय केस",
      latestReplyLabel: "डॉक्टर का ताजा जवाब",
      tabCheckIn: "जांच",
      tabReplies: "जवाब",
      tabSettings: "सेटिंग्स",
      noiseWarning: "आसपास शोर ज्यादा है या आवाज साफ नहीं मिली।",
      noiseSpeakPrompt: "कृपया शांत जगह पर जाएं और फिर से कोशिश करें।",
      silenceWarning: "क्या आप बोल रहे हैं? कृपया अब बोलें।",
      silenceSpeakPrompt: "क्या आप सुन रहे हैं? कृपया अपने लक्षण बताएं।",
      silenceReturnedIdle: "समय समाप्त, पिछले उत्तर सुरक्षित हैं।",
      micBlockedTitle: "माइक्रोफोन की अनुमति बंद है",
      micBlockedInstructions:
        "ब्राउज़र के एड्रेस बार में लॉक आइकन दबाकर माइक्रोफोन को अनुमति दें और फिर कोशिश करें।",
      misheardPrompt: "मुझे यह सुनाई दिया:",
      misheardFallbackTyping:
        "दो बार साफ समझ नहीं आया। कृपया नीचे लिखें — डॉक्टर इसकी जांच करेंगे।",
      needsHumanReviewBadge: "डॉक्टर समीक्षा आवश्यक",
      followUpFeverQuestion: "क्या आपको १००°F से ज्यादा बुखार है?",
      followUpBreathingQuestion: "क्या आपको सांस लेने में तकलीफ हो रही है?",
      photoOfferTitle: "घाव, सूजन या टांकों की फोटो भेजना चाहेंगे?",
      photoOfferSubtitle: "डॉक्टर को दिखाने के लिए वैकल्पिक फोटो।",
      confirmReadbackPrefix: "आपका सारांश यह है:",
      reRecordLimitReached: "अधिकतम ३ बार री-रिकॉर्ड हो चुका है।",
      reRecordsRemaining: "बाकी मौके",
      redFlagBannerTitle: "आपातकालीन चेतावनी",
      redFlagUrgentInstruction:
        "यह गंभीर स्थिति हो सकती है! कृपया तुरंत १०८ पर कॉल करें या नजदीकी इमरजेंसी अस्पताल जाएं। डॉक्टर को तुरंत अलर्ट भेज दिया गया है।",
      offlineQueuedBadge: "सेव किया गया, नेटवर्क आने पर भेजा जाएगा",
      doctorReplyTitle: "डॉक्टर का जवाब",
      noReplyYet: "डॉक्टर के जवाब का इंतजार है...",
      noRepliesEmptyTitle: "अभी डॉक्टर का कोई जवाब नहीं आया है",
      noRepliesEmptyBody: "जैसे ही डॉक्टर आपकी रिपोर्ट देखेंगे, उनका सुझाव यहाँ दिखाई देगा।",
      originalLabel: "मूल संदेश",
      statusStepSent: "भेजा गया",
      statusStepSeen: "देखा गया",
      statusStepReplied: "जवाब मिला",
      safetyDisclaimer:
        "VaaniCare कोई निदान या सलाह नहीं देता। सभी चिकित्सा सलाह केवल आपके डॉक्टर से आती है।",
      typeSymptomsPlaceholder: "यहाँ अपने लक्षण लिखें...",
      speechUnsupportedFallback: "नीचे दिया उदाहरण चुनें या अपने लक्षण लिखें:",
      transcriptCardTitle: "आपकी बात",
      summaryCardTitle: "सारांश",
      selectCaseLabel: "केस बदलें",
      settingsTitle: "सेटिंग्स",
      settingsLanguage: "भाषा चुनें",
      settingsTextSize: "अक्षरों का आकार",
      settingsTextNormal: "सामान्य",
      settingsTextLarge: "बड़ा",
      settingsTextXLarge: "बहुत बड़ा",
      settingsVoiceSpeed: "आवाज की गति",
      settingsSound: "आवाज और अलर्ट",
      settingsSoundOn: "चालू",
      settingsSoundOff: "बंद",
      settingsSystemStatus: "सिस्टम स्थिति",
      settingsLogOut: "लॉग आउट",
      fallbackToastSpeech: "ब्राउज़र वॉइस पहचान मोड सक्रिय है।",
      fallbackToastSummary: "ऑफलाइन कीवर्ड सारांश का उपयोग किया गया है।",
      emergencyNumber: "१०८",
      callEmergencyBtn: "१०८ पर कॉल करें",
    },
    buttonLabels: {
      speakNow: "बोलें",
      done: "पूरा हुआ",
      yes: "हाँ",
      no: "नहीं",
      noSayAgain: "नहीं, फिर से बोलें",
      confirmAndSend: "डॉक्टर को भेजें",
      reRecord: "फिर से रिकॉर्ड करें",
      skipPhoto: "छोड़ें",
      takePhoto: "फोटो लें",
      play: "सुनें",
      replay: "फिर से सुनें",
      retryMic: "फिर कोशिश करें",
      submitTyped: "भेजें",
      newCheckIn: "नई जांच",
      close: "बंद करें",
    },
  },
  gu: {
    code: "gu",
    name: "Gujarati",
    nativeName: "ગુજરાતી",
    ttsVoice: "gu-IN",
    speechLang: "gu-IN",
    greeting: "નમસ્તે! આજે તમને કેવું લાગે છે? તમારા લક્ષણો આરામથી જણાવો.",
    dictionaryTerms: [
      ...ENGLISH_CODE_MIX_TERMS,
      "તાવ",
      "ઉધરસ",
      "શ્વાસ",
      "ટાંકા",
      "સોજો",
      "ઘા",
      "છાતીમાં દુખાવો",
      "લોહી નીકળવું",
      "ચક્કર",
      "ઉલટી",
      "ફોલ્લી",
      "દુખાવો",
    ],
    redFlagKeywords: {
      chestPain: ["છાતીમાં દુખાવો", "છાતીમાં દુખે", "chest pain", "chhatima dukhavo"],
      severeBreathlessness: [
        "શ્વાસ લેવામાં તકલીફ",
        "શ્વાસ નથી લેવાતો",
        "ગૂંગળામણ",
        "severe breathlessness",
        "cannot breathe",
      ],
      heavyBleeding: [
        "વધારે લોહી",
        "ખૂબ લોહી વહે",
        "લોહી બંધ નથી",
        "heavy bleeding",
      ],
    },
    sampleUtterances: [
      {
        label: "ટાંકા અને સોજો",
        text: "કાલથી ઘૂંટણના stitches પાસે સોજો અને હળવો તાવ છે, થોડું દુખે છે.",
      },
      {
        label: "તાવ અને ઉધરસ",
        text: "બે દિવસથી 101 fever અને ઉધરસ છે, tablet લીધી પણ આરામ નથી.",
      },
      {
        label: "છાતીમાં દુખાવો",
        text: "અત્યારે અચાનક છાતીમાં દુખાવો થાય છે અને શ્વાસ નથી લેવાતો.",
      },
    ],
    caseNames: {
      "case-1": "ઘૂંટણનું ઓપરેશન",
      "case-2": "વાયરલ તાવ અને શ્વાસ દેખરેખ",
      "case-3": "હૃદય દૈનિક તપાસ",
      "case-4": "એપેન્ડિક્સ ઓપરેશન",
    },
    symptomTagLabels: {
      fever: "તાવ",
      cough: "ઉધરસ",
      "breathing trouble": "શ્વાસની તકલીફ",
      swelling: "સોજો",
      stitches: "ટાંકા",
      rash: "ફોલ્લી",
      wound: "ઘા",
      pain: "દુખાવો",
      dizziness: "ચક્કર",
      nausea: "ઉલટી",
      BP: "બ્લડ પ્રેશર",
      sugar: "શુગર",
      "chest pain": "છાતીમાં દુખાવો",
      "severe breathlessness": "તીવ્ર શ્વાસ",
      "heavy bleeding": "વધુ લોહી",
      "general symptom": "સામાન્ય લક્ષણ",
      "red flag": "તાત્કાલિક લક્ષણ",
    },
    prompts: {
      helloGreetingPrefix: "નમસ્તે,",
      tapMicToStart: "બોલવા માટે ગોળ બટન દબાવો",
      listeningNow: "સાંભળી રહ્યા છીએ... આરામથી બોલો",
      speakingNow: "વાંચીને સંભળાવી રહ્યા છીએ...",
      processingNow: "તમારા લક્ષણો સમજી રહ્યા છીએ...",
      confirmingNow: "કૃપા કરીને તપાસો અને મોકલો",
      sentSuccess: "ડૉક્ટરને વિગત મોકલી દેવાઈ છે!",
      caseTypeLabels: {
        post_op: "ઓપરેશન પછી",
        disease: "રોગ દેખરેખ",
        daily_checkin: "દૈનિક તપાસ",
      },
      dayLabel: "દિવસ",
      pinLabel: "પિન",
      switchCaseTitle: "તમારો કેસ પસંદ કરો",
      activeCaseLabel: "સક્રિય કેસ",
      latestReplyLabel: "ડૉક્ટરનો તાજો જવાબ",
      tabCheckIn: "તપાસ",
      tabReplies: "જવાબો",
      tabSettings: "સેટિંગ્સ",
      noiseWarning: "આસપાસ ઘણો અવાજ છે અથવા અવાજ સંભળાયો નહીં.",
      noiseSpeakPrompt: "કૃપા કરીને શાંત જગ્યાએ જાઓ અને ફરી પ્રયાસ કરો.",
      silenceWarning: "શું તમે હજી બોલી રહ્યા છો? કૃપા કરીને અત્યારે બોલો.",
      silenceSpeakPrompt: "શું તમે ત્યાં છો? કૃપા કરીને તમારા લક્ષણો જણાવો.",
      silenceReturnedIdle: "સમય પૂરો થયો, અગાઉના જવાબો સાચવેલા છે.",
      micBlockedTitle: "માઇક્રોફોનની મંજૂરી બંધ છે",
      micBlockedInstructions:
        "બ્રાઉઝરના એડ્રેસ બારમાં લોક આઇકન પર ટૅપ કરીને માઇક્રોફોનને મંજૂરી આપો અને ફરી પ્રયાસ કરો.",
      misheardPrompt: "મને આ પ્રમાણે સંભળાયું:",
      misheardFallbackTyping:
        "બે વખત સ્પષ્ટ સંભળાયું નહીં. કૃપા કરીને નીચે લખો — ડૉક્ટર તેની તપાસ કરશે.",
      needsHumanReviewBadge: "ડૉક્ટર સમીક્ષા જરૂરી",
      followUpFeverQuestion: "શું તમને ૧૦૦°F કરતાં વધારે તાવ છે?",
      followUpBreathingQuestion: "શું તમને શ્વાસ લેવામાં તકલીફ થાય છે?",
      photoOfferTitle: "ઘા, સોજો કે ટાંકાનો ફોટો ઉમેરવો છે?",
      photoOfferSubtitle: "ડૉક્ટરને બતાવવા માટે વૈકલ્પિક ફોટો.",
      confirmReadbackPrefix: "તમારો સારાંશ આ મુજબ છે:",
      reRecordLimitReached: "મહત્તમ ૩ વખત ફરી રેકોર્ડ થઈ ગયું છે.",
      reRecordsRemaining: "બાકી રહેલા મોકા",
      redFlagBannerTitle: "તાત્કાલિક ચેતવણી",
      redFlagUrgentInstruction:
        "આ ગંભીર લક્ષણ હોઈ શકે છે! કૃપા કરીને તરત જ ૧૦૮ પર કૉલ કરો અથવા નજીકની ઇમરજન્સી હોસ્પિટલમાં જાઓ. ડૉક્ટરને તાત્કાલિક જાણ કરી દેવાઈ છે.",
      offlineQueuedBadge: "સાચવેલું છે, નેટવર્ક આવતાં મોકલાશે",
      doctorReplyTitle: "ડૉક્ટરનો જવાબ",
      noReplyYet: "ડૉક્ટરના જવાબની રાહ જોવાઈ રહી છે...",
      noRepliesEmptyTitle: "હજી ડૉક્ટરનો કોઈ જવાબ આવ્યો નથી",
      noRepliesEmptyBody: "ડૉક્ટર તમારી વિગત તપાસશે એટલે તેમનો જવાબ અહીં દેખાશે.",
      originalLabel: "મૂળ સંદેશ",
      statusStepSent: "મોકલાયું",
      statusStepSeen: "જોવાયું",
      statusStepReplied: "જવાબ આવ્યો",
      safetyDisclaimer:
        "VaaniCare નિદાન કે દવા સલાહ આપતું નથી. બધી તબીબી સલાહ ફક્ત તમારા ડૉક્ટર તરફથી જ આવે છે.",
      typeSymptomsPlaceholder: "અહીં તમારા લક્ષણો લખો...",
      speechUnsupportedFallback: "નીચેનું ઉદાહરણ પસંદ કરો અથવા તમારા લક્ષણો લખો:",
      transcriptCardTitle: "તમારી વાત",
      summaryCardTitle: "સારાંશ",
      selectCaseLabel: "કેસ બદલો",
      settingsTitle: "સેટિંગ્સ",
      settingsLanguage: "ભાષા પસંદ કરો",
      settingsTextSize: "અક્ષરોનું કદ",
      settingsTextNormal: "સામાન્ય",
      settingsTextLarge: "મોટું",
      settingsTextXLarge: "ખૂબ મોટું",
      settingsVoiceSpeed: "અવાજની ઝડપ",
      settingsSound: "અવાજ અને એલર્ટ",
      settingsSoundOn: "ચાલુ",
      settingsSoundOff: "બંધ",
      settingsSystemStatus: "સિસ્ટમ સ્થિતિ",
      settingsLogOut: "લોગ આઉટ",
      fallbackToastSpeech: "બ્રાઉઝર અવાજ ઓળખ મોડ ચાલુ છે.",
      fallbackToastSummary: "ઓફલાઇન શબ્દ-આધારિત સારાંશ વપરાયો છે.",
      emergencyNumber: "૧૦૮",
      callEmergencyBtn: "૧૦૮ ઇમરજન્સી કૉલ કરો",
    },
    buttonLabels: {
      speakNow: "બોલો",
      done: "પૂરું થયું",
      yes: "હા",
      no: "ના",
      noSayAgain: "ના, ફરીથી કહો",
      confirmAndSend: "ડૉક્ટરને મોકલો",
      reRecord: "ફરી રેકોર્ડ કરો",
      skipPhoto: "છોડો",
      takePhoto: "ફોટો લો",
      play: "સાંભળો",
      replay: "ફરી સાંભળો",
      retryMic: "ફરી પ્રયાસ કરો",
      submitTyped: "મોકલો",
      newCheckIn: "નવી તપાસ",
      close: "બંધ કરો",
    },
  },
  en: {
    code: "en",
    name: "English",
    nativeName: "English",
    ttsVoice: "en-IN",
    speechLang: "en-IN",
    greeting: "Hello! How are you feeling today? Please tell us your symptoms comfortably.",
    dictionaryTerms: [
      ...ENGLISH_CODE_MIX_TERMS,
      "fever",
      "cough",
      "chest pain",
      "breathlessness",
      "swelling",
      "stitches",
      "bleeding",
      "dizziness",
      "nausea",
      "wound",
      "pain",
    ],
    redFlagKeywords: {
      chestPain: [
        "chest pain",
        "heart pain",
        "pain in chest",
        "angina",
        "severe chest pain",
      ],
      severeBreathlessness: [
        "severe breathlessness",
        "cannot breathe",
        "can't breathe",
        "shortness of breath",
        "gasping for air",
        "struggling to breathe",
      ],
      heavyBleeding: [
        "heavy bleeding",
        "bleeding heavily",
        "lot of blood",
        "bleeding won't stop",
        "severe bleeding",
      ],
    },
    sampleUtterances: [
      {
        label: "Post-op swelling & mild fever",
        text: "Since yesterday there is swelling near the knee stitches and mild 101 fever, with slight pain.",
      },
      {
        label: "Fever, cough & fatigue",
        text: "Having 101 fever and dry cough for 2 days, feeling tired even after taking paracetamol.",
      },
      {
        label: "Emergency: sudden chest pain",
        text: "Suddenly having severe chest pain and finding it very hard to breathe.",
      },
    ],
    caseNames: {
      "case-1": "Knee Replacement Post-Op",
      "case-2": "Viral Fever & Respiratory Monitoring",
      "case-3": "Cardiac Daily Check-in",
      "case-4": "Appendectomy Post-Op",
    },
    symptomTagLabels: {
      fever: "Fever",
      cough: "Cough",
      "breathing trouble": "Breathing Trouble",
      swelling: "Swelling",
      stitches: "Stitches",
      rash: "Rash",
      wound: "Wound",
      pain: "Pain",
      dizziness: "Dizziness",
      nausea: "Nausea",
      BP: "Blood Pressure",
      sugar: "Blood Sugar",
      "chest pain": "Chest Pain",
      "severe breathlessness": "Severe Breathlessness",
      "heavy bleeding": "Heavy Bleeding",
      "general symptom": "General Symptom",
      "red flag": "Red Flag",
    },
    prompts: {
      helloGreetingPrefix: "Hello,",
      tapMicToStart: "Tap mic orb to speak",
      listeningNow: "Listening... speak freely",
      speakingNow: "Reading aloud...",
      processingNow: "Transcribing with Wispr Flow...",
      confirmingNow: "Please review and confirm",
      sentSuccess: "Report sent to your doctor!",
      caseTypeLabels: {
        post_op: "Post-Operation",
        disease: "Disease Monitoring",
        daily_checkin: "Daily Check-in",
      },
      dayLabel: "Day",
      pinLabel: "PIN",
      switchCaseTitle: "Select your case",
      activeCaseLabel: "Active Case",
      latestReplyLabel: "Doctor's Latest Advice",
      tabCheckIn: "Check-in",
      tabReplies: "Replies",
      tabSettings: "Settings",
      noiseWarning: "Too much background noise or no clear speech detected.",
      noiseSpeakPrompt: "Please move to a quiet place and try again.",
      silenceWarning: "Are you still there? Please speak now.",
      silenceSpeakPrompt: "We didn't hear you. Please tell us your symptoms.",
      silenceReturnedIdle: "Timed out, previous answers preserved.",
      micBlockedTitle: "Microphone Access Blocked",
      micBlockedInstructions:
        "Please allow microphone access in your browser or device settings and tap Retry.",
      misheardPrompt: "Here is what we heard:",
      misheardFallbackTyping:
        "Could not hear clearly. Please type below — your doctor will review it.",
      needsHumanReviewBadge: "Doctor Review Needed",
      followUpFeverQuestion: "Do you have fever above 100°F?",
      followUpBreathingQuestion: "Are you having difficulty breathing?",
      photoOfferTitle: "Would you like to attach a photo of wound or swelling?",
      photoOfferSubtitle: "Optional photo for your doctor.",
      confirmReadbackPrefix: "Here is your summary:",
      reRecordLimitReached: "Maximum 3 re-records reached.",
      reRecordsRemaining: "Re-records left",
      redFlagBannerTitle: "Emergency Warning (Red Flag)",
      redFlagUrgentInstruction:
        "This may be an urgent medical condition! Please call 108 or go to the nearest emergency hospital immediately. Your doctor has been alerted.",
      offlineQueuedBadge: "Saved offline, will send once connected",
      doctorReplyTitle: "Doctor's Advice",
      noReplyYet: "Waiting for doctor's response...",
      noRepliesEmptyTitle: "No doctor replies yet",
      noRepliesEmptyBody: "Once your doctor reviews your symptoms, their reply will appear here.",
      originalLabel: "Original",
      statusStepSent: "Sent",
      statusStepSeen: "Seen",
      statusStepReplied: "Replied",
      safetyDisclaimer:
        "VaaniCare does not provide diagnosis or drug prescriptions. All medical advice comes strictly from your doctor.",
      typeSymptomsPlaceholder: "Type your symptoms here in English...",
      speechUnsupportedFallback: "Choose a sample or type your symptoms below:",
      transcriptCardTitle: "Your Speech",
      summaryCardTitle: "Triage Summary",
      selectCaseLabel: "Change Case",
      settingsTitle: "Settings",
      settingsLanguage: "Language / भाषा",
      settingsTextSize: "Text Size",
      settingsTextNormal: "Normal",
      settingsTextLarge: "Large",
      settingsTextXLarge: "Extra Large",
      settingsVoiceSpeed: "Voice Speed",
      settingsSound: "Sound & Chime",
      settingsSoundOn: "On",
      settingsSoundOff: "Off",
      settingsSystemStatus: "System Status",
      settingsLogOut: "Log Out",
      fallbackToastSpeech: "Wispr Flow voice capture ready.",
      fallbackToastSummary: "Offline keyword summary used.",
      emergencyNumber: "108",
      callEmergencyBtn: "Call 108 Emergency",
    },
    buttonLabels: {
      speakNow: "Speak",
      done: "Done",
      yes: "Yes",
      no: "No",
      noSayAgain: "No, Say Again",
      confirmAndSend: "Send to Doctor",
      reRecord: "Re-record",
      skipPhoto: "Skip Photo",
      takePhoto: "Take Photo",
      play: "Listen",
      replay: "Replay",
      retryMic: "Retry",
      submitTyped: "Submit",
      newCheckIn: "New Check-in",
      close: "Close",
    },
  },
};

export const LANGUAGE_LIST: LanguageConfig[] = [
  LANGUAGES.en,
  LANGUAGES.mr,
  LANGUAGES.hi,
  LANGUAGES.gu,
];

export function detectRedFlagKeywords(text: string, lang: LanguageCode): string | null {
  const normalized = text.toLowerCase();
  const allLangs: LanguageConfig[] = [LANGUAGES[lang], ...LANGUAGE_LIST.filter((l) => l.code !== lang)];
  for (const cfg of allLangs) {
    if (cfg.redFlagKeywords.chestPain.some((kw) => normalized.includes(kw.toLowerCase()))) {
      return "Severe chest pain reported";
    }
    if (cfg.redFlagKeywords.severeBreathlessness.some((kw) => normalized.includes(kw.toLowerCase()))) {
      return "Severe breathlessness reported";
    }
    if (cfg.redFlagKeywords.heavyBleeding.some((kw) => normalized.includes(kw.toLowerCase()))) {
      return "Heavy bleeding reported";
    }
  }
  return null;
}

export function formatLocalizedNumber(num: number, lang: LanguageCode): string {
  if (lang === "en") return String(num);
  const digitsMap: Record<"mr" | "hi" | "gu", string[]> = {
    mr: ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"],
    hi: ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"],
    gu: ["૦", "૧", "૨", "૩", "૪", "૫", "૬", "૭", "૮", "૯"],
  };
  return String(num)
    .split("")
    .map((ch) => (ch >= "0" && ch <= "9" ? digitsMap[lang][Number(ch)] : ch))
    .join("");
}
