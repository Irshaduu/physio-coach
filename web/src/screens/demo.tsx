import { useText } from '../text';
import { Empty } from '../ui/empty';

export function DemoScreen() {
  return <Empty title={useText().title_demo} />;
}
