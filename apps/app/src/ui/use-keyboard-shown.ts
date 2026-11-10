import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

export function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const showing = Keyboard.addListener('keyboardDidShow', () => {
      setShown(true);
    });
    const hiding = Keyboard.addListener('keyboardDidHide', () => {
      setShown(false);
    });
    return () => {
      showing.remove();
      hiding.remove();
    };
  }, []);
  return shown;
}
