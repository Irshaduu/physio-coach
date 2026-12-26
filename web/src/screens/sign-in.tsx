import { useText } from '../text';
import { Empty } from '../ui/empty';

export function SignInScreen() {
  return <Empty title={useText().title_sign_in} />;
}
