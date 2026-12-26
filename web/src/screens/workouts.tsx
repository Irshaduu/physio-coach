import { useText } from '../text';
import { Empty } from '../ui/empty';

export function WorkoutsScreen() {
  return <Empty title={useText().title_workouts} />;
}
