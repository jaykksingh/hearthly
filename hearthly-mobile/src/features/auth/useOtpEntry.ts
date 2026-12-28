import { useCallback, useEffect, useRef, useState } from 'react';

/** Seconds before the code can be re-sent. */
export const RESEND_SECONDS = 30;

/** Seconds left until `deadline` (epoch ms), ticking once a second. */
export function useCountdown(deadline: number | null): number {
  const calc = () =>
    deadline ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : 0;
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    setLeft(calc());
    if (!deadline) {
      return;
    }
    const id = setInterval(() => {
      const next = calc();
      setLeft(next);
      if (next <= 0) {
        clearInterval(id);
      }
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline]);
  return left;
}

type Opts = {
  /** Seconds until resend is allowed when the screen opens. */
  initialResendS?: number;
  /** Called once a full 6-digit code is submitted. Any 6 digits are accepted. */
  onVerified: () => void;
};

/**
 * Local state for an OTP step, shared by the customer OTP screen and the
 * partner phone+OTP screen: the code, SMS-autofill detection and the 30 s
 * resend timer. There is no backend: any 6 digits verify.
 */
export function useOtpEntry({ initialResendS, onVerified }: Opts) {
  const [code, setCodeState] = useState('');
  const [autofilled, setAutofilled] = useState(false);
  const [resendDeadline, setResendDeadline] = useState<number | null>(
    initialResendS ? Date.now() + initialResendS * 1000 : null,
  );
  const resendLeft = useCountdown(resendDeadline);
  const prevLen = useRef(0);

  const setCode = useCallback((next: string) => {
    // A jump from at most one digit to a full code is the OS filling it in.
    setAutofilled(next.length === 6 && prevLen.current <= 1);
    prevLen.current = next.length;
    setCodeState(next);
  }, []);

  const verify = useCallback(
    (c: string = code) => {
      if (c.length !== 6) {
        return false;
      }
      onVerified();
      return true;
    },
    [code, onVerified],
  );

  /**
   * After a code was sent (or re-sent): restarts the timer (the API says how
   * long) and clears the boxes.
   */
  const send = useCallback((resendS: number = RESEND_SECONDS) => {
    setResendDeadline(Date.now() + resendS * 1000);
    prevLen.current = 0;
    setCodeState('');
    setAutofilled(false);
  }, []);

  return {
    code,
    setCode,
    autofilled,
    verify,
    send,
    resendLeft,
    canResend: resendLeft === 0,
  };
}
