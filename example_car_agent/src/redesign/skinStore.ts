import RNFS from 'react-native-fs';
import { applySkin, currentSkin, DEFAULT_SKIN, notifySkinChange, SKIN_NAMES, type SkinName } from './theme';

// The chosen skin survives a restart: one small file in the app's documents folder (like the conversation settings).
const path = () => `${RNFS.DocumentDirectoryPath}/skin.json`;

async function readSaved(): Promise<SkinName> {
  try {
    if (!(await RNFS.exists(path()))) return DEFAULT_SKIN;
    const s = JSON.parse(await RNFS.readFile(path(), 'utf8'))?.skin;
    return SKIN_NAMES.includes(s) ? s : DEFAULT_SKIN;
  } catch (error) {
    console.log('[Skin] could not be read, using the default:', String(error));
    return DEFAULT_SKIN;
  }
}

/** At startup: shows the saved skin (the default until it is read). */
export async function loadSavedSkin(): Promise<void> {
  const s = await readSaved();
  if (s !== currentSkin()) {
    applySkin(s);
    notifySkinChange();
  }
}

/** From the settings: shows the skin now and keeps it for the next start. */
export async function setSkin(s: SkinName): Promise<void> {
  if (s !== currentSkin()) {
    applySkin(s);
    notifySkinChange();
  }
  try {
    await RNFS.writeFile(path(), JSON.stringify({ skin: s }), 'utf8');
  } catch (error) {
    console.log('[Skin] could not be saved:', String(error));
  }
}
