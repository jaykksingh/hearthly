import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import '@/shared/i18n';
import PhotoTile from '../src/features/customer/PhotoTile';

describe('customer fidelity', () => {
  it('PhotoTile renders a labelled placeholder with caption', async () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(
        <PhotoTile label="Bill photo" caption="Tap to zoom" fill />,
      );
    });
    expect(r.root.findByProps({ accessibilityLabel: 'Bill photo' })).toBeTruthy();
    expect(JSON.stringify(r.toJSON())).toContain('Tap to zoom');
  });
});
