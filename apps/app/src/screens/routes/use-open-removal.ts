import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { Removal } from '../../model/what-goes';
import type { RootStackParamList } from './params';

export function useOpenRemoval(): (removal: Removal) => void {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (removal) => {
    navigation.navigate('Remove', { removal });
  };
}
