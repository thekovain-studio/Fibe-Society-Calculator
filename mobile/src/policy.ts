/** The privacy policy. The app shows it, and `npm run policy` makes the web page from it. */
export interface Policy {
  title: string;
  updated: string;
  sections: Array<{ title: string; body: string[] }>;
}

export const privacyPolicy = (
  lang: "en" | "hi",
  { app, publisher, email }: { app: string; publisher: string; email: string }
): Policy =>
  lang === "hi"
    ? {
        title: "गोपनीयता नीति",
        updated: "24 दिसंबर 2026 से लागू",
        sections: [
          {
            title: "संक्षेप में",
            body: [
              `${app} ऐप ${publisher} ने बनाया है। आप जो भी लिखते हैं, वह आपके फ़ोन पर ही रहता है, जब तक आप सोसायटी के कर्मचारी के रूप में अपनी सोसायटी के सर्वर में साइन इन नहीं करते। हमें वह नहीं मिलता और हम उसे देख नहीं सकते, सिवाय उसके जो आप हमें रिपोर्ट में लिखते हैं।`,
            ],
          },
          {
            title: "ऐप क्या रखता है",
            body: [
              "लोन की जानकारी जो आप लिखते हैं: रकम, तारीखें, बकाया महीने, RD और शेयर बैलेंस, और चाहें तो सदस्य का नाम, सदस्य नंबर और लोन नंबर।",
              "दूसरे कैलकुलेटरों में लिखे आँकड़े, और सोसायटी की दरें अगर आप उन्हें बदलते हैं।",
              "आपकी पसंद: भाषा, हल्का या गहरा रूप, और वाइब्रेशन।",
              "अगर आप PIN लगाते हैं, तो PIN नहीं बल्कि उसका बदला हुआ रूप फ़ोन के सुरक्षित स्टोर में रखा जाता है।",
            ],
          },
          {
            title: "अगर आप सोसायटी के सर्वर में साइन इन करते हैं",
            body: [
              "यह सिर्फ़ उन कर्मचारियों के लिए है जिन्हें सोसायटी ने अनुमति दी है। इसके बिना ऐप किसी से नहीं जुड़ता।",
              "सर्वर खोजने के लिए ऐप आपके Wi-Fi के पतों से पूछता है। फिर वह आपकी यूज़र ID, पासवर्ड, इस फ़ोन का दिया हुआ नाम और खोजे गए शब्द सुरक्षित कनेक्शन से आपकी सोसायटी के अपने सर्वर को भेजता है। इनमें से कुछ भी हमें नहीं मिलता, सिवाय उस रिपोर्ट के जो आप खुद भेजते हैं (नीचे देखें)।",
              "सर्वर से वह सोसायटी की दरें पढ़ता है और, जिस सदस्य को आप खोलते हैं, उसका नाम, सदस्य नंबर, जुड़ने की तारीख, लोन, RD व शेयर बैलेंस, लोन पात्रता, साख अंक, खातों की प्रविष्टियाँ, और रिटायरमेंट की तारीख। वह आपका अपना नाम, पद, ई-मेल पता और यूज़र अधिकार, और सोसायटी का कैलेंडर, सूचनाएँ, अलर्ट, जल्द रिटायर होने वाले सदस्य, समूह बीमा और कुल आँकड़े भी पढ़ता है। आपको वही दिखता है जिसकी सोसायटी आपको अनुमति देती है। ऐप सोसायटी के रिकॉर्ड में कुछ नहीं बदलता। सोसायटी यह रिकॉर्ड रख सकती है कि आपने किन सदस्यों को खोला, और अपने सदस्यों की जानकारी के लिए वही ज़िम्मेदार है।",
              "आपका पासवर्ड फ़ोन पर कभी नहीं रखा जाता। साइन इन और इस फ़ोन की मंज़ूरी फ़ोन के सुरक्षित स्टोर में रहती है। वहाँ से पढ़ी गई जानकारी में से सिर्फ़ दरें, कैलेंडर और आपका भरा हुआ लोन फ़ोन पर रहते हैं; बाकी सब ऐप बंद करते ही चला जाता है। साइन आउट करने पर सर्वर से भरे गए लोन, कैलेंडर और न भेजी गई रिपोर्ट ऐप से हटा दी जाती हैं। शेयर की गई फ़ाइलें नहीं हटतीं।",
              "अगर आप फ़िंगरप्रिंट से खोलना चालू करते हैं, तो उँगली की जाँच आपका फ़ोन करता है। ऐप उसे न देखता है, न रखता है।",
            ],
          },
          {
            title: "अगर आप कोई समस्या बताते हैं",
            body: [
              "सिर्फ़ आपके भेजने पर, सोसायटी का सर्वर आपका लिखा हुआ, जोड़ी गई तस्वीर, आपका नाम और पद, ऐप का वर्शन और फ़ोन का मॉडल आगे भेजता है। यह Atlassian Jira के ज़रिए हमें मिलता है, जहाँ हम अपना काम रखते हैं, और एक कॉपी सोसायटी के पास रहती है।",
              "कृपया सदस्यों के नाम, नंबर और रकम न लिखें। हम रिपोर्ट का इस्तेमाल सिर्फ़ जवाब देने और ऐप को बेहतर बनाने के लिए करते हैं।",
            ],
          },
          {
            title: "ऐप क्या नहीं करता",
            body: [
              "कोई विज्ञापन या ट्रैकिंग नहीं है। आपकी खुद भेजी गई रिपोर्ट के अलावा ऐप आपकी जानकारी हमें नहीं भेजता, और साइन इन करने पर सिर्फ़ आपकी अपनी सोसायटी के सर्वर को भेजता है।",
              "ऐप आपके संपर्क, लोकेशन, फ़ोटो या मैसेज नहीं देखता, और न ही ऐसी कोई फ़ाइल जो आपने नहीं चुनी।",
            ],
          },
          {
            title: "जब आप कुछ शेयर करते हैं",
            body: [
              "स्टेटमेंट या बैकअप फ़ोन से बाहर तभी जाता है जब आप उसे कॉपी या शेयर करते हैं। आप जिस ऐप या व्यक्ति को चुनते हैं, उसे वह मिलता है, और उस पर उस ऐप की अपनी नीति लागू होती है।",
              "बैकअप फ़ाइल में सभी सेव किए गए लोन होते हैं और वह एन्क्रिप्ट नहीं होती, इसलिए उसे सुरक्षित रखें। बैकअप वापस लाते समय ऐप सिर्फ़ वही फ़ाइल पढ़ता है जो आप चुनते हैं।",
              "शेयर करने के लिए बनी PDF या बैकअप की एक कॉपी ऐप की निजी जगह में रहती है। अगली बार शेयर करने पर या ऐप दोबारा खोलने पर वह हटा दी जाती है।",
            ],
          },
          {
            title: "सुरक्षा",
            body: [
              "जानकारी ऐप की निजी जगह में रहती है, जिसे दूसरे ऐप नहीं खोल सकते। Android पर वह Google बैकअप में शामिल नहीं होती।",
              "PIN दूसरों को ऐप खोलने से रोकता है। वह लोन की जानकारी को अलग से एन्क्रिप्ट नहीं करता, इसलिए फ़ोन पर भी स्क्रीन लॉक रखें।",
            ],
          },
          {
            title: "जानकारी कब तक रहती है और कैसे हटाएँ",
            body: [
              "जानकारी तब तक रहती है जब तक आप उसे न हटाएँ। सेव किया गया लोन सूची से हटाएँ, या सेटिंग्स में मौजूदा लोन साफ़ करें। हर कैलकुलेटर के नीचे उसे खाली करने का बटन है।",
              "ऐप हटाने पर उसकी सारी जानकारी फ़ोन से हट जाती है। हमारे पास कोई कॉपी नहीं है, इसलिए वह सिर्फ़ आपके अपने बैकअप से वापस आ सकती है। शेयर की गई बैकअप फ़ाइलें वहीं रहती हैं जहाँ आपने रखी हैं, जब तक आप उन्हें न हटाएँ।",
            ],
          },
          {
            title: "ऐप स्टोर",
            body: [
              "जिस ऐप स्टोर से आपने ऐप लिया है, वह अपनी नीति के अनुसार इंस्टॉल और क्रैश की जानकारी इकट्ठा कर सकता है और हमें उसका सार दिखा सकता है। उसमें आपके लोन की जानकारी नहीं होती।",
            ],
          },
          {
            title: "बच्चे",
            body: ["यह ऐप वयस्कों के लिए है और बच्चों के लिए नहीं बनाया गया है।"],
          },
          {
            title: "बदलाव और सवाल",
            body: [
              "अगर यह नीति बदलती है, तो नई नीति और उसकी तारीख यहाँ दिखाई जाएगी।",
              ...(email ? [`गोपनीयता के बारे में सवाल हों, तो ${publisher} को ${email} पर लिखें।`] : []),
            ],
          },
        ],
      }
    : {
        title: "Privacy policy",
        updated: "In effect from 24 December 2026",
        sections: [
          {
            title: "In short",
            body: [
              `${app} is made by ${publisher}. Everything you enter stays on your phone, unless you are society staff and sign in to your own society's server. We do not receive it and cannot see it, except what you write in a report to us.`,
            ],
          },
          {
            title: "What the app keeps",
            body: [
              "The loan details you enter: amounts, dates, unpaid months, RD and share balances and, if you choose, the member's name, member number and loan number.",
              "The figures you enter in the other calculators, and the society rates if you change them.",
              "Your choices: language, light or dark look, and vibration.",
              "If you set a PIN, a scrambled form of it, never the PIN itself, in the phone's protected store.",
            ],
          },
          {
            title: "If you sign in to your society's server",
            body: [
              "This is only for staff whom a society has allowed. Without it the app connects to nothing.",
              "To find the server, the app asks the addresses on the Wi-Fi you are on. It then sends your user ID, password, the name you give this phone and the words you search for to your society's own server, over a protected connection. None of it comes to us, except a report you choose to send (see below).",
              "From the server it reads the society's rates and, for a member you open: name, member number, joining date, loans, RD and share balances, loan eligibility, Saakh score, account entries, and retirement date. It also reads your own name, role, e-mail address and user rights as the society has them, and the society's calendar, notices, alerts, members who retire soon, group insurance and total figures. You see only what the society allows you to. The app changes nothing in the society's records. The society may keep a record of which members you open, and is responsible for its members' information.",
              "Your password is never kept on the phone. The sign-in, and the approval of this phone, are kept in the phone's protected store. Of what the app reads there, only the rates, the calendar and a loan you fill in are kept on the phone; everything else is gone when you close it. When you sign out, those loans, the calendar and an unsent report are removed from the app. Files you shared are not.",
              "If you turn on opening with a fingerprint, your phone checks the finger. The app never sees or keeps it.",
            ],
          },
          {
            title: "If you report a problem",
            body: [
              "Only when you press Send, your society's server passes on what you wrote, the picture if you added one, your name and role, the app's version and the phone's model. It goes to us through Atlassian Jira, the service in which we keep our work, and your society keeps a copy.",
              "Please leave out members' names, numbers and amounts. We use a report only to answer it and to improve the app.",
            ],
          },
          {
            title: "What the app does not do",
            body: [
              "There are no advertisements or tracking. Apart from a report you send yourself, the app does not send your information to us, or to anyone other than your own society's server when you sign in to it.",
              "It does not look at your contacts, location, photos or messages, or at any file you have not picked.",
            ],
          },
          {
            title: "When you share something",
            body: [
              "A statement or a backup leaves your phone only when you copy or share it. The app or person you choose then receives it, and that app's own policy applies.",
              "A backup file holds every saved loan and is not encrypted, so keep it somewhere safe. When you restore one, the app reads only the file you pick.",
              "A copy of a PDF or backup made for sharing stays in the app's private storage. It is removed when you share again or open the app again.",
            ],
          },
          {
            title: "Security",
            body: [
              "Your information is kept in the app's private storage, which other apps cannot open. On Android it is left out of Google backups.",
              "The PIN keeps other people from opening the app. It does not separately encrypt the loans, so keep a screen lock on your phone too.",
            ],
          },
          {
            title: "How long it is kept, and how to delete it",
            body: [
              "Your information stays until you delete it. Delete a saved loan from the list, or clear the current loan in Settings. Each of the other calculators has a button at the bottom that empties it.",
              "Removing the app removes everything it kept on the phone. We have no copy, so only a backup you made yourself can bring it back. Backup files you shared stay where you put them until you delete them.",
            ],
          },
          {
            title: "App stores",
            body: [
              "The app store you use may collect installation and crash information under its own policy, and show us a summary. It does not include your loan details.",
            ],
          },
          {
            title: "Children",
            body: ["The app is for adults and is not made for children."],
          },
          {
            title: "Changes and questions",
            body: [
              "If this policy changes, the new policy and its date will be shown here.",
              ...(email ? [`For questions about privacy, write to ${publisher} at ${email}.`] : []),
            ],
          },
        ],
      };
