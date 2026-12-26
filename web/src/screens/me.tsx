import { useText } from '../text';
import { Empty } from '../ui/empty';

export function MeScreen() {
  return <Empty title={useText().title_me} />;
}
