import { useParams } from 'react-router';
import { useText } from '../text';
import { Empty } from '../ui/empty';

/** Both /new and /workouts/:id: the same form, empty or filled. */
export function EditScreen() {
  const text = useText();
  const { id } = useParams();
  return <Empty title={id ? text.title_change : text.title_new} />;
}
