import type { Language } from './texts';

type Privacy = { title: string; parts: [name: string, words: string][]; ask: string };

/** Everything here has to be true: when the app or the server changes, this changes with it. */
export const privacy: Record<Language, Privacy> = {
  en: {
    title: 'Privacy',
    parts: [
      [
        'What we keep',
        'What you type and do in the app: your plan, your own exercises with their photos, your sessions, your language, your daily goal, and your name if you give one. All of it is on this phone and, as soon as there is internet, on our server. With an account you have it on any phone.',
      ],
      [
        'What we do not ask for',
        'No email, no phone number, no place. There are no ads and there is no tracking. Nothing is sold or given to anybody else.',
      ],
      [
        'Who can see it',
        'The app shows your photos and your progress only to you. The place and the time are taken out of a photo before it leaves your phone.',
      ],
      ['With a username', 'We store your password in a way that nobody can read, not even us.'],
      [
        'With Google',
        'Google sends us your name and your picture. We keep only your first name, to greet you, and the number of your Google account, to know you again. We do not ask for your email.',
      ],
      [
        'Against robots',
        'Our server counts how often somebody tries to sign in, or starts anew, from one internet address. It forgets that soon after.',
      ],
      [
        'How to delete everything',
        'With one button, at the bottom of "Me". Then everything is gone, on this phone and on our server, and cannot be brought back. Without an account, we also delete what is on our server when you have not opened the app for a year.',
      ],
      [
        'Questions',
        'You can ask us on GitHub. Everybody can read what is written there, so please write nothing about your health.',
      ],
    ],
    ask: 'Ask a question',
  },
  ml: {
    title: 'Privacy',
    parts: [
      [
        'ഞങ്ങൾ സൂക്ഷിക്കുന്നത്',
        'ആപ്പിൽ നിങ്ങൾ എഴുതുന്നതും ചെയ്യുന്നതും: പ്ലാൻ, സ്വന്തം വ്യായാമങ്ങളും അവയുടെ ഫോട്ടോകളും, സെഷനുകൾ, ഭാഷ, ദിവസത്തെ ലക്ഷ്യം, പേര് നൽകിയാൽ അതും. ഇതെല്ലാം ഈ ഫോണിലും, ഇന്റർനെറ്റ് ഉള്ളപ്പോൾ ഞങ്ങളുടെ സെർവറിലും സൂക്ഷിക്കും. അക്കൗണ്ട് ഉണ്ടെങ്കിൽ ഏത് ഫോണിലും ഇതെല്ലാം കിട്ടും.',
      ],
      [
        'ഞങ്ങൾ ചോദിക്കാത്തത്',
        'ഇമെയിൽ, ഫോൺ നമ്പർ, സ്ഥലം: ഇതൊന്നും ചോദിക്കില്ല. പരസ്യമില്ല, നിങ്ങളെ നിരീക്ഷിക്കുന്നുമില്ല. ഒന്നും വിൽക്കുകയോ മറ്റാർക്കും കൊടുക്കുകയോ ഇല്ല.',
      ],
      [
        'ആർക്കൊക്കെ കാണാം',
        'നിങ്ങളുടെ ഫോട്ടോകളും പുരോഗതിയും ആപ്പ് നിങ്ങൾക്ക് മാത്രമേ കാണിക്കൂ. ഫോട്ടോ ഫോണിൽ നിന്ന് പോകുന്നതിനു മുൻപ് അതിലെ സ്ഥലവും സമയവും നീക്കം ചെയ്യും.',
      ],
      ['യൂസർനെയിം ഉപയോഗിച്ചാൽ', 'ആർക്കും, ഞങ്ങൾക്കു പോലും, വായിക്കാൻ കഴിയാത്ത രീതിയിലാണ് പാസ്‌വേഡ് സൂക്ഷിക്കുന്നത്.'],
      [
        'Google ഉപയോഗിച്ചാൽ',
        'Google നിങ്ങളുടെ പേരും ചിത്രവും ഞങ്ങൾക്ക് അയച്ചുതരും. ഞങ്ങൾ സൂക്ഷിക്കുന്നത് രണ്ടു കാര്യം മാത്രം: പേര് വിളിച്ച് സ്വാഗതം ചെയ്യാൻ ആദ്യത്തെ പേരും, നിങ്ങളെ തിരിച്ചറിയാൻ Google അക്കൗണ്ടിന്റെ നമ്പറും. ഇമെയിൽ ചോദിക്കില്ല.',
      ],
      [
        'റോബോട്ടുകളെ തടയാൻ',
        'ഒരു ഇന്റർനെറ്റ് അഡ്രസിൽ നിന്ന് എത്ര തവണ സൈൻ ഇൻ ചെയ്യാനോ പുതുതായി തുടങ്ങാനോ ശ്രമിച്ചു എന്ന് സെർവർ എണ്ണും. കുറച്ചു കഴിഞ്ഞാൽ അത് മായ്ച്ചു കളയും.',
      ],
      [
        'എല്ലാം ഇല്ലാതാക്കാൻ',
        '"Profile" എന്ന പേജിന്റെ താഴെയുള്ള ഒരൊറ്റ ബട്ടൺ മതി. ഫോണിലും സെർവറിലും ഉള്ളതെല്ലാം ഇല്ലാതാകും. തിരിച്ചെടുക്കാൻ കഴിയില്ല. അക്കൗണ്ട് ഇല്ലാത്തവർ ഒരു വർഷം ആപ്പ് തുറന്നില്ലെങ്കിൽ, സെർവറിൽ ഉള്ളത് ഞങ്ങൾ തന്നെ ഇല്ലാതാക്കും.',
      ],
      [
        'ചോദ്യങ്ങൾ',
        'GitHub-ൽ ഞങ്ങളോട് ചോദിക്കാം. അവിടെ എഴുതുന്നത് എല്ലാവർക്കും വായിക്കാം. അതുകൊണ്ട് ആരോഗ്യത്തെക്കുറിച്ച് ഒന്നും എഴുതരുത്.',
      ],
    ],
    ask: 'ഒരു ചോദ്യം ചോദിക്കാം',
  },
};
