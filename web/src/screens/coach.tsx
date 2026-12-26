import { useText } from '../text';
import { Empty } from '../ui/empty';

export function CoachScreen() {
  return <Empty title={useText().title_coach} />;
}
