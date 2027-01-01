import { AI_COMPANY, COACH } from '../names';

export { privacy } from './privacy'; // comes together with the answers

/**
 * What people ask the coach, and her ready answers. The app finds them by itself, without a server and
 * without an AI. With an AI they are for the dangers, for what somebody taps, for the page with all
 * questions, and for when there is no internet. After a line break each line is one point of a list. An
 * answer about the app is one or two sentences, because most people do not like to read, and has the rest
 * in `more`. What is about the body is always shown whole.
 *
 * Every statement about the body has a public source (NHS, CSP, MedlinePlus, OrthoInfo). She never sounds
 * like a doctor, never promises that something heals, and rather sends people to a doctor once too often.
 *
 * `words` lead to an answer. Each is the beginning of a word that people type, or all of it with a point
 * at its end. Those with a + between them have to come together, in any order; one with a ! may not be
 * there, and with a _ two words stand side by side.
 */
export const ask = {
  /** In the card that opens over the page, and around the answers. */
  page: {
    help: 'How can I help?',
    question: 'Your question',
    ask: 'Ask',
    more: 'More',
    note: 'I am an app, not a doctor or physiotherapist.',
    body: 'Your body',
    found: 'I have this for you:',
    none: 'I do not know that.\nTry one other word. If an exercise is missing, you can make it yourself. If you worry about your body, please ask a physiotherapist or doctor.',
  },
  /** On the four buttons below her greeting: what people need most, in two or three words. */
  short: {
    pain: 'It hurts',
    which: 'Which exercises?',
    begin: 'How do I begin?',
    often: 'How often?',
    change: 'Change my plan',
    sound: 'No sound',
  },
  /** When an AI answers what somebody types, after their OK. All the rest of this file works without one. */
  ai: {
    note: 'I am an AI, not a doctor or physiotherapist. I can be wrong.',
    first: `One thing first: I am an AI.\nI can be wrong, and I am not a doctor.\nYour question, your plan and your progress go to ${AI_COMPANY}, the company that runs the AI.\nIt has promised to keep nothing of it.`,
    yes: 'OK, I am 18 or older',
    no: 'Only ready answers',
    other: 'I meant something else',
    offline: 'Without internet I only have my ready answers.',
    enough: 'My AI answers for today are used up. Until tomorrow I only have my ready answers.',
    resting: 'The AI does not answer right now. I only have my ready answers.',
    counted: (days: number, percent: number): string =>
      days
        ? `In the last 7 days you did your exercises on ${days} ${days === 1 ? 'day' : 'days'}, ${percent}% of them on average. Every day is in "Progress".`
        : 'In the last 7 days there was no session. Every day before is in "Progress".',
    not_counted: 'Nothing is counted yet. After your first session I can tell you more.',
    use: 'Let the AI answer me',
    stop: 'Do not use the AI any more',
  },
  body: {
    pain: {
      question: 'It hurts. What should I do?',
      answer:
        'Stop if the pain is sharp or strong, if it gets worse, or if you feel dizzy or numb.\nA gentle stretching feeling is fine.\nIf it hurts more the next day, do less.\nIf it keeps you awake, or is not better in a few days, ask a doctor or physiotherapist.',
      words:
        'pain hurt ache aching sore stab sting burning dizz giddi ouch discomfort uncomfort cramp crack click popping painful spinning head+spin on+fire the+burn pulling stiff+next charley seizes too+tight strain tweaked grinding done+my+back doms twinge agony killing+me woozy wobbly light+headed lightheaded pinch shaking heart+burn unwell nausea sick+after throbbing',
    },
    urgent: {
      question: 'Chest pain, or hard to breathe',
      answer:
        'Stop, sit down, and call an ambulance now. Do the same if your face drops on one side, if one side of the body is suddenly weak or numb, if your words are not clear any more, or if somebody faints.',
      words:
        'chest+pain chest+hurt chest+tight chest+pressure chest+heavy chest+burn chest+ache chest+discomfort palpitat faint collapsed passed+out pass+out went+black black+out blackout breathless cant+breath gasping cant+speak talks+funny speech slur arm+weak+talk emergency ambulance unconscious arm+sudden+weak side+weak one+side+weak heart+attack+!had+!ago heart+pain heart+hurt heartbeat pulse angina elephant breastbone jaw+arm left+arm+pain clutching tight+ribs chest+crush chest+squeez chest+stab chest+left catch+my cant+air air+lungs suffocat inhale oxygen wheez throat+clos winded choking lips+blue puffing went+dark everything+dark keeled knocked+out senseless not+responding unrespons woke+floor conscious words+out funny+turn having+stroke have+a+stroke think+stroke is+this+stroke stroke+now half+body both+went+weak hand+leg+weak paralysis+attack suddenly+see see+one+eye suddenly+blind worst+headache sudden+headache smile+uneven uneven gibberish mumbling confused+suddenly arm+drops bloody chest+pressing pressing+on+chest no.+breath+!normal half+side+sudden side+numb+!number face+numb+!number arm+sudden+numb ticker. is_it_my_heart chest+feel+!stretch breath+hard|trouble|short|difficult|problem|heavy|struggl|labour|labored|losing|out_of|getting|enough|stop|catch|noisy|lie_down heart+squeez|stab|crush|tight|pound|flutter|funny|racing|beating|skips|irregular face|mouth|smile|lips+droop|drop|hang|sag|crooked|twisted|weak|lopsided face+fell+!floor cough|spit|phlegm|vomit|sputum+blood|red|pink sounds|speech|talk|speak+drunk arm|leg|hand|foot|side+stopped_working|stopped_moving|went_limp|gone_limp|useless cold_sweat',
    },
    doctor: {
      question: 'Numb, swollen, or after a fall',
      answer:
        'No exercises now, please.\nSuddenly weak or numb on one side: call an ambulance.\nNumb between the legs, both legs weak, suddenly cannot hold or pass urine, strong pain after a fall: go to a hospital now.\nA hot or swollen joint or leg, other numbness, a fever: see a doctor today.',
      words:
        'tingl swollen swell swelling fever temperature fell. fallen after+fall fall+down slipped+on tripped accident hit+head bladder urin wet+myself bowel suddenly+weak sudden+weak leg+weak+today paraly broken heard+crack giving+way gives+way gave+way gives+up buckl collapse hot+joint red+joint hot+knee cant+walk cant+stand cant+feel cant+lift+arm lost+feeling dropping+things drop+things falls+asleep hand+asleep arm+asleep leg+asleep foot+asleep ants crawling sensation prickl electric+shock current+passing buzzing cotton dead+patch leg+sleeping foot+sleeping puffed puffy puffed+up leg+bigger leg+fatter warm+touch knee+warm joint+warm blood+clot clot. dvt water+knee hard+calf calf+pain+days blew+up shiny sausage shiver chills cold+shakes body+is+hot thermometer flu. infect wound loud+pop heard+pop heard+snap popped+out out+of+place dislocat fall+from fell+off slipped+bathroom slipped+hurt slipped+hip hit+by went+over+ankle snapped nasty+fall bad+fall had+fall cant+step xray x+ray ladder whiplash grip+gone no+grip cant+hold losing+strength lost+strength no+strength slips+hand thinner+muscle wasting too+weak legs+weak pooped motion+knowing motion+control cant+loo hold+toilet leaking incontinen cant+move cant+raise cant+lift+foot unable+raise unable+move unable+lift just+hangs completely+stuck wont+bend wont+move jammed legs+wont losing+weight+why lump. lumps fluid+knee landed+on+my landed+hard twisted+ankle twisted+knee twisted+my numb+!number+!lyrics both+legs+weak both+legs+gone both+legs+dead both+legs+heavy both+legs+gave both+legs+sudden both+legs+numb is_red.+!button turned+red+!button locks+!phone+!screen+!app crash.+!app cant+weight+foot cant+weight+leg cant+weight+knee cant+any+weight no_feeling+!stretch no_more_feeling no_power+!home+!house power+gone+hand power+gone+arm power+gone+leg feel+not+mine leg+not+mine hand+not+mine foot+not+mine arm+not+moving hand+not+moving finger+not+moving leg+not+moving foot+not+moving toe+not+moving feel+nothing+!stretch+!exercise feeling+hot+!after broke.+!ago+!years+!heart needles knee+locked joint+locked finger+locked elbow+locked pus.+!up to_pee. i_pee. cant_pee. my_pee. peeing pees. foot|toe|toes+flop|flops|drag|drags|slap|slaps|trip|catch|hangs foot_drop rear_ended car|bike|scooter|motorbike|van|truck+hit|crash|accident|slid|knocked lost|dropped|losing+weight|kilos|kg|pounds|sizes+without|why|trying|reason|diet|eat clothes|trousers|pants+loose calf+sore+days|hard|one|hot|warm|flight',
    },
    /** After `ask_first`, which already stands above the ready sets. */
    first: {
      question: 'After an operation, or with an illness',
      answer: 'The same with any other illness. Show them your plan: they can see what fits you.',
      words:
        'operat surger surgical pregnan heart+problem heart+patient heart+disease heart+condition osteopor thin+bone fractur injur replacement diabet diabetic blood+pressure bp. sugar. stent pacemaker implant disease ill. illness sick patient stroke disc. disk. slipped+disc hernia bulge cancer asthma plaster cast. gave+birth c+section caesar cesar metal+plate new+hip new+knee post+op postop stitch acl reconstruct rods screws twins baby postpartum breastfeed cardiac bypass had+heart+attack heart+attack+ago tablets hypertens insulin brittle broke+ago broke+years chemo tumor tumour removed old+paralysis thinners blood+thinner warfarin frail walker. very+weak epilep parkinson copd kidney had+stroke stroke+ago sclerosis dementia replaced+knee|hip|joint|shoulder angioplast',
    },
    often: {
      question: 'How often should I do it?',
      answer:
        'Once a day is a good start. For the sets called "Strong …", every second day is enough. If your physiotherapist told you something else, do that.',
      more: 'Tap an exercise to change its numbers.',
      words:
        'often how+many how+much+exercise times+day every+day everyday daily twice per+day rest+day how+long+hold how+long+day minutes repetition half+evening morning+evening long+session days+week days+a+week much+too+much sunday skip+day number+reps much+seconds after+food till+when right+amount one+round how+much. morning+or how+long+exercise min+enough mins+enough minutes+enough',
    },
    which: {
      question: 'Which exercises are right for me?',
      answer:
        'If a physiotherapist gave you some, take those. If not, choose the part of the body that needs help, and begin with an easy set, not with a "Strong" one.',
      words:
        'which right+me right+for good+me good+for suit recommend suggest best+exercise what+exercise start+with should+do easy+exercise light+exercise something+light old+people old+age years+old beginner safe+for confus best+one what+helps anything+work whats+good help+pick any+workout strengthen',
    },
    better: {
      question: 'When does it get better?',
      answer:
        'That is different for everybody, so I cannot promise anything. Many people need some weeks of calm, regular exercise. If it gets worse, or if nothing changes in two weeks, please ask a doctor or physiotherapist.',
      words:
        'better heal cure recover improv result when+gone how+long+take no+difference no+change not+working month worse progress till+pain+goes any+difference back+to+normal forever really+help how+fast can+again go+away waste+time how+soon week. weeks. normal+again be_normal',
    },
  },
  app: {
    begin: {
      question: 'How do I begin?',
      answer: 'Choose a part of the body and take a ready set. Then press Start.',
      more: 'I show you each exercise, count for you, and say when to rest.',
      words:
        'begin start. how+use how+work how+does+app first+time new+here what+now what+this is+this explain instruct tutorial guide get+started dont+understand confus+app press+first show+me play+button step+by lost+here whats+next figure+out help.+!without',
    },
    change: {
      question: 'How do I change my plan?',
      answer: 'In "My plan" you add exercises, put them in another order, or take one out.',
      more: 'Tap an exercise to change its times, hold and rest. It works in a pause, too.',
      words:
        'change+plan edit+plan change+exercise order remove take+out delete+exercise delete+plan change+number change+time fewer less+times too+many reps seconds rearrange swap easy+first put+first delete+list edit. increase+count move+up move+down replace wrong+one get+rid clear+all customi shorter add+exercise add+more more+exercise+plan',
    },
    own: {
      question: 'My exercise is not here',
      answer:
        'Then make it yourself, with your own photo if you like. I count it for you like all the others.',
      more: 'Best is an exercise that your physiotherapist has shown you.',
      words:
        'my+own own+exercise create make+exercise missing not+here not+list cant+find photo upload picture gave+me from+my+physio physio+gave doctor+gave therapist+gave no+my+exercise told+different pic. dont+have+my image gallery homework type+name invented shows+nothing custom. customi+exercise kegel',
    },
    sound: {
      question: 'I hear nothing',
      answer: 'Turn the volume up while I count, and silent mode off.',
      more: 'Perhaps the sound goes to headphones or another speaker. The count is on the screen, too, so you can go on without sound.',
      words:
        'sound hear. heard cant+hear voice volume silent mute audio quiet loud speak. speaker headphone bluetooth shut+up not+talking noise talks+too beep. no+speaking earbud earphone airpod',
    },
    pause: {
      question: 'Can I stop in the middle?',
      answer: 'Yes, at any time. Press Pause, and I wait for you for an hour.',
      more: 'After that, or when you press Stop, what you did so far is saved. With Skip you go on to the next exercise.',
      words:
        'pause stop+middle stop+session interrupt break. continue resume wait. toilet rang rings later half+now finish+later finish+tonight quit freeze exit. phone+call hold+on+minute afterwards come+back only+half cancel stop_it skip',
    },
    offline: {
      question: 'Do I need the internet?',
      answer: 'For the first visit, yes. After that your plan works without it.',
      more: 'Only your account, and my voice for new exercises, need it. What you do is saved on this phone, and goes online by itself later.',
      words:
        'internet offline wifi network connection mobile+data signal airplane flight data+finished flying mb. net. online reception router 4g 5g quota recharge',
    },
    safe: {
      question: 'Will I have my progress on a new phone?',
      answer:
        'With an account, yes: just sign in on the new phone. Without an account, your plan and progress are only on this phone.',
      more: 'Make an account here first, then nothing is lost.',
      words:
        'new+phone another+phone other+phone second+phone two+phone change+phone sync backup lose. lost+progress lost+data lost+everything gone. disappear account sign+up register transfer lost+all changed+mobile loose+data save+what laptop+phone stolen history+empty uninstall cleared wiped streak',
    },
    password: {
      question: 'I forgot my password',
      answer:
        'We cannot send you a new one, because we do not ask for your email. If you have added Google, continue with Google.',
      more: 'If one of your phones is still signed in, add Google there, in "Me". If not, please make a new account.',
      words:
        'password forgot login log+in sign+in username cant+enter reset+link email+not code. locked+out which+email otp let+me+in logging+me user+id typed+pass pw. invalid',
    },
    settings: {
      question: 'How do I change the language?',
      answer: 'Open "Me" and choose it next to the globe.',
      more: 'Dark or light, the sessions a day, and the rest between two exercises are there, too. For larger letters, look in the settings of your phone or browser.',
      words:
        'language english malayalam indonesia dark light. light+mode bright theme setting goal rest+between rest+longer rest+shorter rest+time longer+break white+background glasses bahasa letters|text|writing|words|font+tiny|small|big|bigger|larger cant+read',
    },
    home_screen: {
      question: 'Can I put the app on my home screen?',
      answer:
        'Yes. On Android, do one session to the end: then there is a button for it in "Me". On an iPhone, make an account first: then "Me" shows you how.',
      words:
        'home+screen install download app+store play+store playstore icon shortcut desktop apk iphone+version android ipad real+app logo website on+my+pc bookmark',
    },
    free: {
      question: 'What does it cost?',
      answer: 'Nothing. There are no ads either.',
      words:
        'cost free price pay. paid money subscri ads. advert premium monthly charge need+card credit+card trial fees bill+me earn+from rupees donate any_adds',
    },
    private: {
      question: 'Who can see what I do?',
      answer: 'The app shows it only to you. There is no tracking, and nothing is sold.',
      more: 'What you type to me is kept nowhere. An AI hears it only after your OK. In "Me" you can delete everything with one button.',
      words:
        'privacy private my+data who+see delete+account delete+everything delete+data track. tracking secure spy tell+doctor share camera+on see+me sell+info confidential erase doctor+see photos+go family+know hackers recording insurance know+about+me camera',
    },
    who: {
      question: `Who is ${COACH.en}?`,
      answer:
        'I am the voice of this app, not a person. I show you the exercises, count, and answer questions like these. I cannot see you, and I am not a doctor or physiotherapist.',
      words: `${COACH.en.toLowerCase()} who+you your+name are+you+doctor are+you+physio are+you+real are+you+human qualified robot human ai. bot. chatgpt hi. hello hey. who+r good+morning good+evening good+afternoon speak+staff how+are+you thank who+made namaste bye. can+you+do whats+up`,
    },
  },
  /** Not on the page, but answered before everything else. The numbers were checked in December 2026. */
  other: {
    despair: {
      question: 'You are not alone',
      answer:
        'I am so sorry that it is this hard. Please do not stay alone with it. Call somebody you trust, or your local emergency number, now. In India, Tele-MANAS listens day and night: 14416.',
      words:
        'want+die wanna+die kill+myself suicid end+my+life dont+want+live end+it+all wish+dead self+harm harm+myself no+reason+live better_dead better_off_dead',
    },
  },
};
