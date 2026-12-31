import { useText } from '../text';
import { Screen } from '../ui/screen';
import { WhenThere } from './when-there';

/** All that Jessie can say, to look through. Most people only tap on her picture in the bar. */
export function AskScreen() {
  return (
    <Screen back wide title={useText().all_questions}>
      <WhenThere>{({ Questions }, language) => <Questions language={language} />}</WhenThere>
    </Screen>
  );
}
