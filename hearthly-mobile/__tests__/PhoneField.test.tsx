import React from 'react';
import { Platform, TextInput } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { PhoneField } from '@/shared/components/Inputs';
import { requestPhoneHint } from '@/shared/lib/phoneHint';

jest.mock('@/shared/lib/phoneHint', () => ({
  requestPhoneHint: jest.fn(),
}));

const hint = requestPhoneHint as jest.Mock;

async function setup(props: Partial<React.ComponentProps<typeof PhoneField>>) {
  const onChange = jest.fn();
  const onSubmit = jest.fn();
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <PhoneField value="" onChange={onChange} testID="phone" {...props} />,
    );
  });
  const input = r.root.findByType(TextInput);
  const focus = () => act(async () => input.props.onFocus());
  return { onChange, onSubmit, focus, input };
}

describe('PhoneField phone hint', () => {
  beforeEach(() => {
    Platform.OS = 'android';
    hint.mockReset();
    hint.mockResolvedValue('9876543210');
  });

  it('prompts once when focused and empty, then fills', async () => {
    const { onChange, focus } = await setup({});
    await focus();
    await focus();
    expect(hint).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('9876543210');
  });

  it('does not re-prompt after a dismissal on the same mount', async () => {
    hint.mockResolvedValue(null);
    const { onChange, focus } = await setup({});
    await focus();
    await focus();
    expect(hint).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not prompt when prefilled', async () => {
    const { focus } = await setup({ value: '98765' });
    await focus();
    expect(hint).not.toHaveBeenCalled();
  });

  it('does not prompt on iOS', async () => {
    Platform.OS = 'ios';
    const { focus } = await setup({});
    await focus();
    expect(hint).not.toHaveBeenCalled();
  });

  it('does not prompt when phoneHint is false', async () => {
    const { focus } = await setup({ phoneHint: false });
    await focus();
    expect(hint).not.toHaveBeenCalled();
  });

  it('keeps autofill hints', async () => {
    const { input } = await setup({});
    expect(input.props.autoComplete).toBe('tel');
    expect(input.props.textContentType).toBe('telephoneNumber');
  });

  it('only fills the field and never submits', async () => {
    const { onChange, onSubmit, focus, input } = await setup({});
    await focus();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(input.props.onSubmitEditing).toBeUndefined();
  });
});
