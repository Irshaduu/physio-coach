import { useLocation, useNavigate } from 'react-router';
import { continueSession, type useOpenSession } from '../coach';
import { useText } from '../text';
import { Button } from '../ui/button';
import { Icon } from '../ui/icon';

export type OpenSession = ReturnType<typeof useOpenSession>;

/** Goes on with a session that was left open: "Continue, Quad sets, 7 of 20". */
export function ContinueButton({ open }: { open: NonNullable<OpenSession> }) {
  const text = useText();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <Button
      onClick={() => {
        continueSession(); // first: the voice has to start inside the tap
        if (pathname !== '/go') navigate('/go');
      }}
    >
      <Icon name="play" size={24} />
      <span className="min-w-0 leading-tight">
        {text.continue}{' '}
        <span className="flex justify-center gap-2 text-sm font-medium">
          <span className="truncate">{open.name}</span>{' '}
          <span className="flex-none">{text.done_of(open.done, open.target)}</span>
        </span>
      </span>
    </Button>
  );
}
