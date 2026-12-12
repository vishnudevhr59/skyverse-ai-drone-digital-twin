import { UnitSystem } from '../types/drone';

export function formatAltitude(meters: number, units: UnitSystem): { value: string; unit: string } {
  if (units === 'imperial') {
    return { value: (meters * 3.28084).toFixed(1), unit: 'ft' };
  }
  return { value: meters.toFixed(1), unit: 'm' };
}

export function formatDistance(meters: number, units: UnitSystem): { value: string; unit: string } {
  if (units === 'imperial') {
    const feet = meters * 3.28084;
    if (feet >= 5280) {
      return { value: (feet / 5280).toFixed(2), unit: 'mi' };
    }
    return { value: feet.toFixed(0), unit: 'ft' };
  }
  if (meters >= 1000) {
    return { value: (meters / 1000).toFixed(2), unit: 'km' };
  }
  return { value: meters.toFixed(0), unit: 'm' };
}

export function formatSpeed(ms: number, units: UnitSystem): { value: string; unit: string } {
  if (units === 'imperial') {
    return { value: (ms * 2.23694).toFixed(1), unit: 'mph' };
  }
  return { value: ms.toFixed(1), unit: 'm/s' };
}

export function formatTemp(celsius: number, units: UnitSystem): { value: string; unit: string } {
  if (units === 'imperial') {
    return { value: ((celsius * 9) / 5 + 32).toFixed(1), unit: '°F' };
  }
  return { value: celsius.toFixed(1), unit: '°C' };
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatCoord(val: number, posChar: string, negChar: string): string {
  const dir = val >= 0 ? posChar : negChar;
  return `${Math.abs(val).toFixed(5)}° ${dir}`;
}
