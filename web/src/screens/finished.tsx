import { useText } from '../text';
import { Empty } from '../ui/empty';

export function FinishedScreen() {
  return <Empty title={useText().title_finished} />;
}
