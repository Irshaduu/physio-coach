import { useText } from '../text';
import { Empty } from '../ui/empty';

export function ProgressScreen() {
  return <Empty title={useText().title_progress} />;
}
