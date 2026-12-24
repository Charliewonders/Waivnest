import type { Listing } from '../domain/types';

/**
 * Synthetic demo listings, invented for this sandbox. Names, rescuers,
 * fees and wait times are made up. Nothing was scraped from PetFinder.my
 * or any shelter, and no real animal is represented.
 *
 * Species and alt text describe the photograph actually shown for each
 * listing (see public/images/IMAGE-REGISTER.md). The photo illustrates
 * the synthetic listing. It is not a photo of a real listed animal.
 * Fees span the Malaysian range, including one zero fee and one fee
 * above the RM 350 waiver cap.
 */
export const LISTINGS: Listing[] = [
  {
    id: 'demo-01', name: 'Miso (demo)', species: 'Dog', ageMonths: 96, gender: 'Female',
    feeMYR: 180, health: 'Minor', vaccinated: true, dewormed: true, sterilised: true,
    photoCount: 2, descriptionLength: 90,
    rescuerId: 'demo-rescuer-a', rescuerName: 'Demo Rescuer A', location: 'Kuala Lumpur (demo)',
    image: '/images/animal-01.webp',
    alt: 'Grey and white pit bull type dog wrapped in a soft grey blanket, looking at the camera',
    waitDaysDemo: 214,
  },
  {
    id: 'demo-02', name: 'Kopi (demo)', species: 'Dog', ageMonths: 84, gender: 'Male',
    feeMYR: 250, health: 'Serious', vaccinated: true, dewormed: false, sterilised: false,
    photoCount: 1, descriptionLength: 60,
    rescuerId: 'demo-rescuer-a', rescuerName: 'Demo Rescuer A', location: 'Petaling Jaya (demo)',
    image: '/images/animal-02.webp',
    alt: 'Tan dog with upright ears and a dark collar in warm indoor light, in profile',
    waitDaysDemo: 187,
  },
  {
    id: 'demo-03', name: 'Luna (demo)', species: 'Dog', ageMonths: 24, gender: 'Female',
    feeMYR: 130, health: 'Healthy', vaccinated: true, dewormed: true, sterilised: false,
    photoCount: 6, descriptionLength: 420,
    rescuerId: 'demo-rescuer-b', rescuerName: 'Demo Rescuer B', location: 'Penang (demo)',
    image: '/images/animal-03.webp',
    alt: 'Brown and white border collie standing in warm forest sunlight',
    waitDaysDemo: 21,
  },
  {
    id: 'demo-04', name: 'Batu (demo)', species: 'Dog', ageMonths: 36, gender: 'Male',
    feeMYR: 500, health: 'Healthy', vaccinated: true, dewormed: true, sterilised: true,
    photoCount: 8, descriptionLength: 600,
    rescuerId: 'demo-rescuer-c', rescuerName: 'Demo Rescuer C', location: 'Johor Bahru (demo)',
    image: '/images/animal-04.webp',
    alt: 'Light brown German shepherd mix standing alert in warm sunlight, looking at the camera',
    waitDaysDemo: 64,
  },
  {
    id: 'demo-05', name: 'Sago (demo)', species: 'Dog', ageMonths: 60, gender: 'Male',
    feeMYR: 0, health: 'Healthy', vaccinated: true, dewormed: true, sterilised: true,
    photoCount: 4, descriptionLength: 300,
    rescuerId: 'demo-rescuer-b', rescuerName: 'Demo Rescuer B', location: 'Ipoh (demo)',
    image: '/images/animal-05.webp',
    alt: 'Fluffy dark Finnish Lapphund looking up in warm sunlight',
    waitDaysDemo: 45,
  },
  {
    id: 'demo-06', name: 'Nala (demo)', species: 'Dog', ageMonths: 18, gender: 'Female',
    feeMYR: 150, health: 'Healthy', vaccinated: false, dewormed: true, sterilised: false,
    photoCount: 5, descriptionLength: 260,
    rescuerId: 'demo-rescuer-d', rescuerName: 'Demo Rescuer D', location: 'Kuching (demo)',
    image: '/images/animal-06.webp',
    alt: 'Cream coloured dog lying down calmly indoors, looking at the camera',
    waitDaysDemo: 12,
  },
  {
    id: 'demo-07', name: 'Oyen (demo)', species: 'Cat', ageMonths: 48, gender: 'Male',
    feeMYR: 100, health: 'Minor', vaccinated: false, dewormed: false, sterilised: false,
    photoCount: 1, descriptionLength: 35,
    rescuerId: 'demo-rescuer-a', rescuerName: 'Demo Rescuer A', location: 'Kuala Lumpur (demo)',
    image: '/images/animal-07.webp',
    alt: 'Ginger tabby cat portrait in soft warm light, looking at the camera',
    waitDaysDemo: 156,
  },
  {
    id: 'demo-08', name: 'Puteri (demo)', species: 'Cat', ageMonths: 24, gender: 'Female',
    feeMYR: 280, health: 'Healthy', vaccinated: true, dewormed: true, sterilised: true,
    photoCount: 7, descriptionLength: 520,
    rescuerId: 'demo-rescuer-e', rescuerName: 'Demo Rescuer E', location: 'Shah Alam (demo)',
    image: '/images/animal-08.webp',
    alt: 'Fluffy black cat with glossy fur in soft warm light, looking at the camera',
    waitDaysDemo: 38,
  },
  {
    id: 'demo-09', name: 'Raja (demo)', species: 'Cat', ageMonths: 72, gender: 'Male',
    feeMYR: 350, health: 'Minor', vaccinated: true, dewormed: true, sterilised: false,
    photoCount: 3, descriptionLength: 140,
    rescuerId: 'demo-rescuer-c', rescuerName: 'Demo Rescuer C', location: 'Melaka (demo)',
    image: '/images/animal-09.webp',
    alt: 'Orange and white tabby cat by a window in soft daylight, looking up',
    waitDaysDemo: 121,
  },
  {
    id: 'demo-10', name: 'Cempaka (demo)', species: 'Cat', ageMonths: 18, gender: 'Female',
    feeMYR: 200, health: 'Healthy', vaccinated: true, dewormed: false, sterilised: true,
    photoCount: 4, descriptionLength: 210,
    rescuerId: 'demo-rescuer-d', rescuerName: 'Demo Rescuer D', location: 'Kota Kinabalu (demo)',
    image: '/images/animal-10.webp',
    alt: 'Tabby cat relaxing on a grey sofa cushion in soft daylight',
    waitDaysDemo: 57,
  },
];
