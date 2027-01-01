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
        {(_, language) => {
          const { parts, ask } = privacyOf(language);
          return (
            <>
              {parts.map(([name, words]) => (
                <section key={name}>
                  <h2 className="mb-1 text-lg">
                    <Words>{name}</Words>
                  </h2>
                  <p className="text-soft">
                    <Words>{words}</Words>
                  </p>
                </section>
              ))}
              <a
                href="https://github.com/Irshaduu/physio-coach/issues"
                className="flex min-h-12 items-center self-start font-medium text-green underline underline-offset-4"
              >
                {ask}
              </a>
            </>
          );
        }}
      </WhenThere>
    </Screen>
  );
}
