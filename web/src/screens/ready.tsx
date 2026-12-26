import { useText } from '../text';
import { Empty } from '../ui/empty';

export function ReadyScreen() {
  return <Empty title={useText().title_ready} />;
}
