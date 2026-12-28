import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import '@/shared/i18n';
import {
  Banner,
  Card,
  ChoiceChip,
  EmptyState,
  ErrorState,
  FilterChip,
  ListenButton,
  OtpField,
  PhoneField,
  PrimaryButton,
  RadioCard,
  SecondaryButton,
  SegmentedControl,
  Skeleton,
  Stepper,
  StepProgress,
  TextField,
} from '@/shared/components';

const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
const render = async (el: React.ReactElement) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    r = ReactTestRenderer.create(el);
  });
  mounted.push(r);
  return r;
};

// Unmount so the Skeleton pulse loop stops and Jest can exit.
afterEach(async () => {
  await ReactTestRenderer.act(async () => {
    mounted.splice(0).forEach(r => r.unmount());
  });
});

describe('shared components', () => {
  it('renders every component without crashing', async () => {
    const noop = () => {};
    await render(
      <>
        <PrimaryButton title="Go" onPress={noop} />
        <PrimaryButton title="Go" variant="partner" loading onPress={noop} />
        <SecondaryButton title="Back" onPress={noop} disabled />
        <ListenButton clipUrl="x" />
        <ChoiceChip label="a" selected onPress={noop} />
        <FilterChip label="b" selected onPress={noop} />
        <SegmentedControl
          options={[{ value: 'a', label: 'A' }]}
          value="a"
          onChange={noop}
        />
        <RadioCard title="t" selected onPress={noop} />
        <Stepper value={1} onChange={noop} labelMinus="-" labelPlus="+" />
        <TextField value="x" onChangeText={noop} error="bad" />
        <PhoneField value="9876543210" onChange={noop} />
        <OtpField value="12" onChange={noop} />
        <Card />
        <Banner tone="danger" message="m" />
        <StepProgress current={1} total={4} partner />
        <Skeleton />
        <ErrorState message="e" onRetry={noop} />
        <EmptyState message="none" actionLabel="Add" onAction={noop} />
      </>,
    );
  });

  it('disables the primary button while loading or disabled', async () => {
    const onPress = jest.fn();
    const r = await render(
      <PrimaryButton title="Go" loading onPress={onPress} />,
    );
    const btn = r.root.findByProps({ accessibilityRole: 'button' });
    expect(btn.props.accessibilityState.busy).toBe(true);
    expect(btn.props.disabled).toBe(true);
  });

  it('OtpField only accepts digits and caps the length', async () => {
    const onChange = jest.fn();
    const onComplete = jest.fn();
    const r = await render(
      <OtpField value="" onChange={onChange} onComplete={onComplete} />,
    );
    const input = r.root.findByProps({ textContentType: 'oneTimeCode' });
    expect(input.props.autoComplete).toBe('sms-otp');
    input.props.onChangeText('12a3456789');
    expect(onChange).toHaveBeenCalledWith('123456');
    expect(onComplete).toHaveBeenCalledWith('123456');
  });

  it('PhoneField reports national digits only', async () => {
    const onChange = jest.fn();
    const r = await render(<PhoneField value="" onChange={onChange} />);
    const input = r.root.findByProps({ keyboardType: 'number-pad' });
    input.props.onChangeText('+91 98765 43210');
    expect(onChange).toHaveBeenCalledWith('9876543210');
  });
});
