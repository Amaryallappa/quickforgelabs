import type { Lang } from './types'

// Farmer-facing words. Staff portals stay in English.
const T = {
  farms: { en: 'Farms', mr: 'शेत', kn: 'ಹೊಲಗಳು', hi: 'खेत' },
  add_farm: { en: 'Add farm', mr: 'शेत जोडा', kn: 'ಹೊಲ ಸೇರಿಸಿ', hi: 'खेत जोड़ें' },
  new_job: { en: 'New spray job', mr: 'नवीन फवारणी', kn: 'ಹೊಸ ಸಿಂಪಡಣೆ', hi: 'नया छिड़काव' },
  next_job: { en: 'Next job', mr: 'पुढील काम', kn: 'ಮುಂದಿನ ಕೆಲಸ', hi: 'अगला काम' },
  recent: { en: 'Recent missions', mr: 'अलीकडील फवारणी', kn: 'ಇತ್ತೀಚಿನ ಸಿಂಪಡಣೆ', hi: 'हाल के छिड़काव' },
  bot: { en: 'Bot', mr: 'रोबोट', kn: 'ರೋಬೋಟ್', hi: 'रोबोट' },
  battery: { en: 'Battery', mr: 'बॅटरी', kn: 'ಬ್ಯಾಟರಿ', hi: 'बैटरी' },
  tank: { en: 'Tank', mr: 'टाकी', kn: 'ಟ್ಯಾಂಕ್', hi: 'टंकी' },
  pause: { en: 'Pause', mr: 'थांबवा', kn: 'ನಿಲ್ಲಿಸಿ', hi: 'रोकें' },
  resume: { en: 'Resume', mr: 'पुन्हा सुरू', kn: 'ಮುಂದುವರಿಸಿ', hi: 'फिर शुरू' },
  go_home: { en: 'Send to dock', mr: 'चार्जिंगला पाठवा', kn: 'ಡಾಕ್‌ಗೆ ಕಳುಹಿಸಿ', hi: 'डॉक पर भेजें' },
  help: { en: 'Help and problems', mr: 'मदत', kn: 'ಸಹಾಯ', hi: 'मदद' },
  billing: { en: 'Bills', mr: 'बिल', kn: 'ಬಿಲ್', hi: 'बिल' },
  report_problem: { en: 'Report a problem', mr: 'समस्या कळवा', kn: 'ಸಮಸ್ಯೆ ತಿಳಿಸಿ', hi: 'समस्या बताएं' },
  view_video: { en: 'View video', mr: 'व्हिडिओ पहा', kn: 'ವೀಡಿಯೊ ನೋಡಿ', hi: 'वीडियो देखें' },
  sign_out: { en: 'Sign out', mr: 'बाहेर पडा', kn: 'ಸೈನ್ ಔಟ್', hi: 'साइन आउट' },
  no_farm: { en: 'Add your farm to start', mr: 'सुरू करण्यासाठी शेत जोडा', kn: 'ಪ್ರಾರಂಭಿಸಲು ಹೊಲ ಸೇರಿಸಿ', hi: 'शुरू करने के लिए खेत जोड़ें' },
} satisfies Record<string, Record<Lang, string>>

export type Key = keyof typeof T
export const t = (k: Key, lang: Lang = 'en') => T[k][lang] ?? T[k].en
