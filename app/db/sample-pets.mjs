/**
 * Example pets for the test site. The animals, stories, fees and places are
 * invented. Each story describes only what fits the photo. Photo sources and
 * licences are in docs/PHOTOS.md. Nothing comes from PetFinder.my.
 */
const pexels = (name) => `${name}, Pexels`;

export const pets = [
  { slug: 'oyen', name: 'Oyen', species: 'cat', age_months: 60, sex: 'male', size: 'medium', coat: 'short', mixed: true, health: 'healthy', vaccinated: true, dewormed: true, sterilised: true, fee_sen: 28000, photo_count: 2, area: 'Petaling Jaya', owner: 2, waited: 156,
    photo_path: '/pets/animal-07.webp', photo_alt: 'Oyen, a ginger cat, looking down to one side against a rose wall', photo_credit: pexels('Gültekin Kaya'), photo_focus: '50% 35%',
    story: 'Oyen lived behind a row of shops until the shops closed. He is calm indoors and follows people from room to room, but he keeps his distance from other cats. A quiet home with one or two people would suit him.' },
  { slug: 'miso', name: 'Miso', species: 'dog', age_months: 96, sex: 'female', size: 'large', coat: 'short', mixed: true, health: 'minor', vaccinated: true, dewormed: true, sterilised: true, fee_sen: 18000, photo_count: 2, area: 'Kuala Lumpur', owner: 0, waited: 214,
    photo_path: '/pets/animal-01.webp', photo_alt: 'Miso, a grey and white dog, wrapped in a soft grey blanket', photo_credit: pexels('Matias Mango'), photo_focus: '50% 30%',
    story: 'Miso is eight and has stiff back legs in the mornings. Short walks and a warm blanket keep her happy. She sleeps most of the day and is gentle with children.' },
  { slug: 'kopi', name: 'Kopi', species: 'dog', age_months: 84, sex: 'male', size: 'medium', coat: 'short', mixed: true, health: 'minor', vaccinated: true, dewormed: true, sterilised: false, fee_sen: 25000, photo_count: 1, area: 'Ipoh', owner: 3, waited: 187,
    photo_path: '/pets/animal-02.webp', photo_alt: 'Kopi, a tan dog with upright ears and a dark collar, seen from the side', photo_credit: pexels('Ty Nguyễn'), photo_focus: '50% 40%',
    story: 'Kopi guarded a coffee stall for most of his life. He walks well on a lead and barks only at motorbikes.' },
  { slug: 'raja', name: 'Raja', species: 'cat', age_months: 72, sex: 'male', size: 'medium', coat: 'short', mixed: true, health: 'minor', vaccinated: true, dewormed: true, sterilised: true, fee_sen: 28000, photo_count: 3, area: 'George Town', owner: 2, waited: 132,
    photo_path: '/pets/animal-09.webp', photo_alt: 'Raja, an orange and white cat, sitting by a window and looking up', photo_credit: pexels('Beren Atalay Yıldırım'), photo_focus: '50% 42%',
    story: 'Raja sits at the window from breakfast until noon. He needs soft food because he has lost some teeth. He likes older people and slow mornings.' },
  { slug: 'batu', name: 'Batu', species: 'dog', age_months: 36, sex: 'male', size: 'large', coat: 'medium', mixed: true, health: 'healthy', vaccinated: true, dewormed: true, sterilised: true, fee_sen: 45000, photo_count: 8, area: 'Johor Bahru', owner: 1, waited: 64,
    photo_path: '/pets/animal-04.webp', photo_alt: 'Batu, a light brown dog with dark ears, standing in the sun', photo_credit: pexels('Shoyab Khan'), photo_focus: '60% 25%',
    story: 'Batu needs a garden and two real walks a day. He knows sit, wait and come, and he learns fast for a piece of chicken. He has lived with other dogs and shares his space well. He pulls at the start of a walk and settles after ten minutes.' },
  { slug: 'puteri', name: 'Puteri', species: 'cat', age_months: 24, sex: 'female', size: 'medium', coat: 'long', mixed: true, health: 'healthy', vaccinated: true, dewormed: true, sterilised: true, fee_sen: 28000, photo_count: 7, area: 'Shah Alam', owner: 2, waited: 38,
    photo_path: '/pets/animal-08.webp', photo_alt: 'Puteri, a fluffy black cat, looking at the camera', photo_credit: pexels('Víctor C.'), photo_focus: '50% 35%',
    story: 'Puteri has a long black coat that needs brushing every second day, which she enjoys. She is playful in the evening and quiet at night. She has lived in a flat and uses a litter box. She gets along with calm dogs.' },
  { slug: 'sago', name: 'Sago', species: 'dog', age_months: 60, sex: 'male', size: 'medium', coat: 'long', mixed: false, health: 'healthy', vaccinated: true, dewormed: true, sterilised: true, fee_sen: 0, photo_count: 4, area: 'Cameron Highlands', owner: 1, waited: 45,
    photo_path: '/pets/animal-05.webp', photo_alt: 'Sago, a fluffy black and tan dog, looking up in warm light', photo_credit: pexels('Lorenzo Manera'), photo_focus: '55% 40%',
    story: 'Sago has a thick coat, so he needs a cool home. His last family moved abroad. He is used to children and waits politely for his food.' },
  { slug: 'manis', name: 'Manis', species: 'dog', age_months: 18, sex: 'female', size: 'medium', coat: 'medium', mixed: true, health: 'healthy', vaccinated: false, dewormed: true, sterilised: false, fee_sen: 15000, photo_count: 5, area: 'Kuching', owner: 3, waited: 12,
    photo_path: '/pets/animal-06.webp', photo_alt: 'Manis, a cream dog, lying down with her paws crossed', photo_credit: pexels('Harsh Kukadiya'), photo_focus: '50% 40%',
    story: 'Manis was found at a bus stop with a rope around her neck. She is shy for the first hour and then does not leave your side. She still needs her vaccinations.' },
  { slug: 'luna', name: 'Luna', species: 'dog', age_months: 24, sex: 'female', size: 'medium', coat: 'long', mixed: false, health: 'healthy', vaccinated: true, dewormed: true, sterilised: false, fee_sen: 30000, photo_count: 6, area: 'Taiping', owner: 1, waited: 21,
    photo_path: '/pets/animal-03.webp', photo_alt: 'Luna, a brown and white dog, walking in a sunny forest', photo_credit: pexels('Elina Volkova'), photo_focus: '45% 62%',
    story: 'Luna runs, herds and thinks all day. She suits someone who hikes or trains dogs. Left alone with nothing to do, she will rearrange your shoes. She is friendly with everyone she meets and travels well in a car.' },
  { slug: 'cempaka', name: 'Cempaka', species: 'cat', age_months: 30, sex: 'female', size: 'medium', coat: 'short', mixed: true, health: 'healthy', vaccinated: true, dewormed: true, sterilised: true, fee_sen: 20000, photo_count: 4, area: 'Melaka', owner: 0, waited: 52,
    photo_path: '/pets/animal-10.webp', photo_alt: 'Cempaka, a tabby cat, stretched out on a grey sofa', photo_credit: pexels('Christy Rice'), photo_focus: '48% 60%',
    story: 'Cempaka will take the best seat in the house and let you sit next to it. She is healthy, tidy and happy on her own while you work.' },
];
