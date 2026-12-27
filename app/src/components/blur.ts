import tiny from '@/lib/blur.json';

/** The blurred picture that holds a photo's place until the sharp one has loaded. */
export function blurred(src: string): { placeholder: 'blur'; blurDataURL: string } | undefined {
  const small = (tiny as Record<string, string>)[src];
  return small ? { placeholder: 'blur', blurDataURL: small } : undefined;
}
/** The same for a rescuer's own photo, which the site makes small when asked. */
export const blurredUpload = (src: string) => ({ backgroundImage: `url("${src}?small")`, backgroundSize: 'cover' });
