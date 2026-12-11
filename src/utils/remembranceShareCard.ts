import { Linking, Share } from 'react-native';

import type { TodayRemembrance } from './todayRemembrance';
import {
  buildRemembranceShareCard,
  remembranceShareWhatsAppUrl,
} from './remembranceShareText';

export {
  buildRemembranceShareCard,
  remembranceShareLabel,
  remembranceShareWhatsAppUrl,
} from './remembranceShareText';

function shareWasDismissed(error: unknown) {
  const message = error instanceof Error ? error.message : String(error || '');
  return /cancel|dismiss|did not share|user did not/i.test(message);
}

export async function shareRemembranceToWhatsApp(row: TodayRemembrance) {
  const card = buildRemembranceShareCard(row);
  const url = remembranceShareWhatsAppUrl(row);
  try {
    if (await Linking.canOpenURL(url)) {
      await Linking.openURL(url);
      return;
    }
  } catch {
    // واتساب غير مثبت، أو المحاكي. ورقة المشاركة تحمل النص.
  }
  try {
    await Share.share({ message: card });
  } catch (error) {
    if (shareWasDismissed(error)) return;
    throw error;
  }
}
