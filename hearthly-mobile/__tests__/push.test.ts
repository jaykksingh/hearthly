import { getApps } from '@react-native-firebase/app';
import {
  deleteToken,
  getToken,
  onMessage,
} from '@react-native-firebase/messaging';
import {
  getPushToken,
  startPush,
  stopPush,
  subscribeToPush,
} from '@/services/push';

const mocked = <T extends (...args: any[]) => any>(fn: T) =>
  fn as unknown as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  mocked(getApps).mockReturnValue([{}]);
});

describe('push', () => {
  it('gets the token after sign-in, shows foreground messages, and deletes the token on log out', async () => {
    let deliver: (m: unknown) => Promise<void> = async () => {};
    mocked(onMessage).mockImplementation((_m, fn) => {
      deliver = fn;
      return () => {};
    });
    const seen: string[] = [];
    const unsubscribe = subscribeToPush(n => seen.push(`${n.title}|${n.body}`));

    const stop = await startPush();
    expect(getPushToken()).toBe('test-fcm-token');
    await deliver({
      messageId: 'm1',
      notification: { title: 'Worker assigned', body: 'Ramesh arrives at 4 pm' },
    });
    expect(seen).toEqual(['Worker assigned|Ramesh arrives at 4 pm']);

    stop();
    unsubscribe();
    await stopPush();
    expect(deleteToken).toHaveBeenCalledTimes(1);
    expect(getPushToken()).toBeNull();
  });

  it('does nothing in a build without Firebase config', async () => {
    mocked(getApps).mockReturnValue([]);
    await startPush();
    await stopPush();
    expect(getToken).not.toHaveBeenCalled();
    expect(deleteToken).not.toHaveBeenCalled();
    expect(getPushToken()).toBeNull();
  });

  it('never throws when FCM fails (offline, no APNs key)', async () => {
    mocked(getToken).mockRejectedValueOnce(new Error('SERVICE_NOT_AVAILABLE'));
    await expect(startPush()).resolves.toEqual(expect.any(Function));
    expect(getPushToken()).toBeNull();
  });
});
