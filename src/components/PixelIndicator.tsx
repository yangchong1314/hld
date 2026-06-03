import React from 'react';
import type { Status } from '../lib/status';
import { STATUS_LABEL } from '../lib/status';
import LampLens from './LampLens';
import PixelSprite from './PixelSprite';
import './PixelIndicator.css';

interface PixelIndicatorProps {
  status: Status;
}

const PixelIndicator: React.FC<PixelIndicatorProps> = ({ status }) => {
  const lit = status !== 'off';
  const offDim = '#454a58';

  return (
    <div className={`pixel-indicator pixel-indicator--${status}`}>
      <div className="pixel-indicator__housing">
        <LampLens
          status={status}
          active={lit}
          dimColor={offDim}
          size="lg"
        >
          <PixelSprite status={status} />
        </LampLens>
      </div>
      <div className="pixel-indicator__label">{STATUS_LABEL[status]}</div>
    </div>
  );
};

export default PixelIndicator;
