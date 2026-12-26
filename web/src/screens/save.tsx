import { useText } from '../text';
import { Empty } from '../ui/empty';

export function SaveScreen() {
  return <Empty title={useText().title_save} />;
}
