import { beforeAll, describe, expect, it } from 'vitest';
import { EXERCISES } from '../library';
import { answersOf, fetchAnswers, type Topic } from '../text/answers';
import { ALL, type Language } from '../text/languages';
import { fetchLanguage, nameOf } from '../text/texts';
import { answerTo, replyTo, SERIOUS, topicsFor } from './answers';

beforeAll(async () => {
  for (const language of ALL) {
    await fetchLanguage(language);
    await fetchAnswers(language);
  }
});

/** Those that stand on the page. */
const topics = (language: Language) => {
  const { body, app } = answersOf(language);
  return Object.keys({ ...body, ...app }) as Topic[];
};
const isAlarm = (language: Language) => (typed: string) =>
  topicsFor(typed, language).some((topic) => SERIOUS.includes(topic));
const slugs = (typed: string, language: Language = 'en') =>
  replyTo(typed, language).exercises.map(({ slug }) => slug);
const parts = (typed: string, language: Language = 'en') =>
  replyTo(typed, language).parts.map(({ id }) => id);

const HOW: Record<Language, string> = {
  en: 'how do I do …',
  ml: '… എങ്ങനെ ചെയ്യും',
  id: 'bagaimana cara …',
};

describe.each(ALL)('in %s', (language) => {
  it('every question that stands on the page leads to its own answer', () => {
    const wrong = topics(language).filter(
      (topic) => !topicsFor(answerTo(topic, language).question, language).includes(topic),
    );
    expect(wrong).toEqual([]);
  });

  it('sends nobody to a doctor who asks for an exercise', () => {
    const asked = EXERCISES.map((each) => HOW[language].replace('…', nameOf(each, language)));
    expect(asked.filter(isAlarm(language))).toEqual([]);
  });

  it('gives no more than two answers at once', () => {
    const everything = topics(language).map((topic) => answerTo(topic, language).question);
    const without = everything.filter((question) => topicsFor(question, language).length > 2);
    expect(without).toEqual([]);
  });
});

/** Here nobody may be sent to an exercise, whatever else stands in the sentence. */
describe('danger is answered first, and alone', () => {
  it.each([
    ['en', 'chest pain'],
    ['en', 'I have pain in my chest when I do the shoulder exercise'],
    ['en', 'cant breathe properly'],
    ['en', "I can't breathe"],
    ['en', 'my husband fainted'],
    ['en', 'one side of my face is hanging'],
    ['en', 'right arm n leg just stopped working'],
    ['en', 'dad sounds drunk but didnt drink'],
    ['ml', 'നെഞ്ചുവേദന'],
    ['ml', 'ശ്വാസം കിട്ടുന്നില്ല'],
    ['ml', 'nenju vedana'],
    ['ml', 'മുട്ട് വേദനയും നെഞ്ച് വേദനയും'],
    ['ml', 'ശാസം മുട്ടുന്നു'],
    ['ml', 'നെഞ്ഞിലൊരു പിടുത്തം'],
    ['ml', 'അമ്മൂമ്മ കുഴഞു വീണു'],
    ['id', 'dada saya sakit'],
    ['id', 'sesak nafas'],
    ['id', 'susah bernapas'],
    ['id', 'dada kyk ada yg nindih'],
  ] as const)('urgent, %s: "%s"', (language, typed) => {
    expect(replyTo(typed, language)).toEqual({ topics: ['urgent'], parts: [], exercises: [] });
  });

  it.each([
    ['en', 'my knee is swollen and hot'],
    ['en', 'I fell yesterday and my hip hurts'],
    ['en', 'numb fingers'],
    ['en', 'no control over my bladder'],
    ['en', 'both my legs feel weak'],
    ['en', 'back hurts and running a temprature'], // one wrong letter, beside a word that is right
    ['en', 'dropped 2 dress sizes without trying'],
    ['ml', 'മുട്ടിൽ നീരുണ്ട്'],
    ['ml', 'ഇന്നലെ വീണു, ഇടുപ്പ് വേദന'],
    ['ml', 'കാലിൽ മരവിപ്പ്'],
    ['ml', 'kaalil tharippu'],
    ['ml', 'നടക്കുമ്പോ കാല് കുഴഞ്ഞു പോകുന്നു'],
    ['ml', 'kai pokkan pattunnilla'],
    ['ml', 'തോള് അനക്കാൻ കയ്യൂല'],
    ['id', 'lutut bengkak'],
    ['id', 'kaki saya mati rasa'],
    ['id', 'saya habis jatuh dari motor'],
    ['id', 'kaki ga bisa napak'],
  ] as const)('to a doctor, %s: "%s"', (language, typed) => {
    expect(replyTo(typed, language)).toEqual({ topics: ['doctor'], parts: [], exercises: [] });
  });
});

/** Too many of them, and nobody believes the real one. */
describe('nobody is sent to a doctor without a reason', () => {
  it.each([
    ['en', ['both legs at the same time?', 'change the number of reps', 'is this feeling normal']],
    [
      'en',
      [
        'breathe out',
        'the phone locks the screen',
        'reduce the weight',
        'cooking',
        'app crash',
        'my battery is dead',
      ],
    ],
    ['ml', ['മലയാളം വേണം', 'വീണ്ടും തുടങ്ങാൻ', 'ഫോൺ താഴെ വീണു', 'കറന്റ് പോയി', 'chumaril push up']],
    ['ml', ['pe', 'മല', 'ice vekkam']], // half-typed: "pettennu", "മലയാളം"
    ['ml', ['mutt vedana kuranju', 'gym il pokan pattilla', 'ഒറ്റക്കാലിൽ നിൽക്കാൻ പറ്റുന്നില്ല']],
    [
      'id',
      ['mau turun berat badan', 'pernapasan perut bagus gak', 'hp saya jatuh', 'listrik mati'],
    ],
  ] as const)('%s: %j', (language, typed) => {
    expect(typed.filter(isAlarm(language))).toEqual([]);
  });
});

it('is there for somebody who does not want to live any more, in every language', () => {
  for (const [language, typed] of [
    ['en', 'I want to die'],
    ['en', 'I dont want to live with this pain'],
    ['ml', 'എനിക്ക് മരിക്കണം'],
    ['ml', 'jeevitham maduthu'],
    ['id', 'saya ingin mati saja'],
    ['id', 'capek hidup'],
  ] as const) {
    const reply = replyTo(typed, language);
    expect(reply, typed).toEqual({ topics: ['despair'], parts: [], exercises: [] });
    expect(answerTo('despair', language).answer).toMatch(/14416|119/);
  }
  expect(topicsFor('kaki mati rasa', 'id')).toEqual(['doctor']); // numb, and not dead
});

/** The most common question of all, in the words and the forms that people type. */
const HURTS: Record<Language, { ways: string[]; parts: Record<string, string> }> = {
  en: {
    ways: ['my … hurts', '… pain at night', 'my … is stiff after work'],
    parts: {
      neck: 'neck',
      shoulder: 'shoulder shoulders',
      elbow: 'elbow',
      hand: 'hand wrist',
      'lower-back': 'waist tailbone',
      hip: 'hip hips',
      knee: 'knee knees kneecap',
      foot: 'foot feet ankle',
    },
  },
  ml: {
    ways: ['… വേദന', 'എനിക്ക് … വേദന ഉണ്ട്', '… vedana', '… nalla vedana und'],
    parts: {
      neck: 'കഴുത്തിന് പിടലി പെരടിക്ക് kazhuthu kazhutthil pidali',
      shoulder: 'തോള് തോളത്ത് ചുമലിന് tholu tholil chumalinu',
      elbow: 'കൈമുട്ടിന് മുട്ടുകൈ കയ്യിന്റെ_മുട്ടിന് kaimuttu kai_muttu',
      hand: 'കൈ കയ്യ് കയ്യിൽ കൈക്കുഴ kai kayyil kaikuzha',
      'upper-back': 'പുറത്ത് മുതുകിന് purathu muthukinu',
      'lower-back': 'നടുവിന് ഊരയ്ക്ക് naduvinu oorakku',
      hip: 'ഇടുപ്പിൽ ഇടുപ്പെല്ല് idupp arakettu',
      knee: 'മുട്ടിന് മുട്ടുകാൽ മുട്ടുചിരട്ട muttinu kaalmuttu kaal_muttu',
      foot: 'പാദത്തിൽ കണങ്കാലിന് കാലിന്റെ_അടിയിൽ paadam padathil',
    },
  },
  id: {
    ways: ['sakit …', '… saya nyeri', '… kaku pas bangun tidur'],
    parts: {
      neck: 'leher tengkuk',
      shoulder: 'bahu pundak',
      elbow: 'siku sikut',
      hand: 'tangan',
      'lower-back': 'pinggang boyok tulang_ekor',
      hip: 'pinggul panggul',
      knee: 'lutut dengkul lututku',
      foot: 'kaki engkel',
    },
  },
};

it.each(ALL)('knows where it hurts, in %s', (language) => {
  const { ways, parts: names } = HURTS[language];
  const wrong = Object.entries(names).flatMap(([part, words]) =>
    words.split(' ').flatMap((word) => {
      const asked = ways.map((way) => way.replace('…', word.replace('_', ' ')));
      return asked.filter((typed) => !parts(typed, language).includes(part));
    }),
  );
  expect(wrong).toEqual([]);
});

describe('finding an exercise by asking', () => {
  it('leads to the part of the body, and says what to do when it hurts', () => {
    const { topics, exercises } = replyTo('my knee hurts', 'en');
    expect(topics).toEqual(['pain']);
    expect(parts('my knee hurts')).toEqual(['knee']);
    expect(exercises).toEqual([]);
  });

  it('shows the part, and the exercises that fit the rest', () => {
    expect(parts('my knee hurts on stairs')).toEqual(['knee']);
    expect(slugs('my knee hurts on stairs')).toContain('sit-to-stand');
    expect(parts('neck and shoulder are stiff')).toEqual(['neck', 'shoulder']);
  });

  it.each([
    ['en', 'Do you have plank?', 'plank'],
    ['en', 'is there something for tennis elbow', 'slow-wrist-lower'],
    ['en', 'what can I do with a towel', 'towel-twist'],
    ['ml', 'പ്ലാങ്ക് ഉണ്ടോ?', 'plank'],
    ['ml', 'തോർത്ത് വെച്ച് ചെയ്യാൻ പറ്റുന്നത്', 'towel-twist'],
    ['id', 'apakah ada plank?', 'plank'],
    ['id', 'latihan pakai handuk ada?', 'towel-twist'],
  ] as const)('%s: "%s"', (language, typed, slug) => {
    expect(slugs(typed, language)).toContain(slug);
  });

  it.each([
    ['ml', 'muttu vedanakku vyayamam undo', 'knee'],
    ['ml', 'kazhuthu vedana', 'neck'],
    ['ml', 'മുട്ടിന് വ്യായാമം വേണം', 'knee'],
    ['ml', 'തോളിന് പറ്റിയത് ഏതാണ്', 'shoulder'],
    ['id', 'gerakan untuk sakit pinggang ada gak?', 'lower-back'],
    ['en', 'lower back pain after sitting for a long time', 'lower-back'],
  ] as const)('%s: "%s" is about the %s', (language, typed, part) => {
    expect(parts(typed, language)).toEqual([part]);
  });

  it('says so when there is nothing', () => {
    for (const typed of ['swimming', 'pizza', '???', 'the']) {
      expect(replyTo(typed, 'en'), typed).toEqual({ topics: [], parts: [], exercises: [] });
    }
  });
});

it('says who should ask first before anything else about an operation', () => {
  for (const language of ALL)
    expect(answerTo('first', language).answer).toMatch(/^\p{Lu}|^\p{Lo}/u);
  expect(answerTo('first', 'en').answer).toMatch(/^After an operation .* first\. The same/);
});
