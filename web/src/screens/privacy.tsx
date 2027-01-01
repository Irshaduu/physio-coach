import { useText } from '../text';
import { privacyOf } from '../text/answers';
import { Screen } from '../ui/screen';
import { Words } from '../ui/words';
import { WhenThere } from './when-there';

/** Has an address of its own: Google asks for one, and people may want to read it before anything else. */
export function PrivacyScreen() {
  return (
    <Screen back title={useText().privacy}>
      <WhenThere>
        {({ AiChoice }, language) => {
          return privacyOf(language).parts.map(([name, words, has]) => (
            <section key={name}>
              <h2 className="mb-1 text-lg">
                <Words>{name}</Words>
              </h2>
              <p className="text-soft">
                <Words>{words}</Words>
              </p>
              {has === 'ai' && <AiChoice language={language} />}
            </section>
          ));
        }}
      </WhenThere>
    </Screen>
  );
}
