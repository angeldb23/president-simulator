import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Globe2, Plus, Search, Shuffle, Sparkles, UserCheck } from 'lucide-react';
import { createCustomCountry } from '../data/countries';
import { ALL_WORLD_COUNTRIES } from '../data/worldCountries';
import type {
  CountryConfig,
  DifficultyMode,
  ElectoralSystem,
  Ideology,
  PlayerProfile,
  Profession,
  StrategyPath,
  ToneMode,
} from '../types/game';

interface SetupWizardProps {
  onStartGame: (
    country: CountryConfig,
    difficulty: DifficultyMode,
    tone: ToneMode,
    player: PlayerProfile
  ) => void;
}

const PROFESSIONS: { id: Profession; label: string; desc: string }[] = [
  { id: 'abogado', label: 'Abogado/a', desc: 'Buen piso de rosca institucional y fondos.' },
  { id: 'economista', label: 'Economista', desc: 'Más presencia mediática y credibilidad técnica.' },
  { id: 'periodista', label: 'Periodista', desc: 'Arrancás con conocimiento público y prensa.' },
  { id: 'sindicalista', label: 'Dirigente Gremial', desc: 'Capital político y llegada territorial.' },
  { id: 'empresario', label: 'Empresario/a', desc: 'Caja inicial alta, pero mayor rechazo de arranque.' },
  { id: 'militante_barrial', label: 'Referente Barrial', desc: 'Militancia real y buena imagen de base.' },
  { id: 'influencer', label: 'Creador Digital', desc: 'Alto alcance viral, cero estructura territorial.' },
];

const IDEOLOGIES: { id: Ideology; label: string }[] = [
  { id: 'izquierda', label: 'Izquierda' },
  { id: 'centroizquierda', label: 'Centroizquierda' },
  { id: 'centro', label: 'Centro / Pragmático' },
  { id: 'centroderecha', label: 'Centroderecha' },
  { id: 'derecha', label: 'Derecha' },
  { id: 'libertario', label: 'Libertario' },
];

interface NamePool {
  first: string[];
  last: string[];
  cities?: string[];
}

const COUNTRY_PROFILES: Record<string, NamePool> = {
  argentina: {
    first: ['Tomás', 'Lucía', 'Mateo', 'Valentina', 'Santiago', 'Camila', 'Martín', 'Sofía', 'Joaquín', 'Agustina', 'Nicolás', 'Florencia', 'Facundo', 'Micaela'],
    last: ['Vega', 'Ferreyra', 'Sosa', 'Benítez', 'Peralta', 'Quiroga', 'Cabrera', 'Giménez', 'Pereyra', 'Acosta', 'Ibarra', 'Córdoba', 'Ledesma', 'Alonso'],
    cities: ['Buenos Aires', 'Córdoba', 'Rosario', 'Mendoza', 'Tucumán', 'La Plata', 'Salta', 'Mar del Plata'],
  },
  brasil: {
    first: ['Gabriel', 'Juliana', 'Lucas', 'Beatriz', 'Rafael', 'Mariana', 'Thiago', 'Camila', 'Bruno', 'Larissa', 'Felipe', 'Amanda'],
    last: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida', 'Nascimento', 'Lima', 'Ferreira', 'Carvalho'],
    cities: ['São Paulo', 'Río de Janeiro', 'Belo Horizonte', 'Curitiba', 'Porto Alegre', 'Salvador', 'Brasilia'],
  },
  chile: {
    first: ['Matías', 'Javiera', 'Sebastián', 'Catalina', 'Benjamín', 'Constanza', 'Vicente', 'Francisca', 'Cristóbal', 'Antonia'],
    last: ['González', 'Muñoz', 'Rojas', 'Díaz', 'Pérez', 'Soto', 'Contreras', 'Sepúlveda', 'Morales', 'Valdivia'],
    cities: ['Santiago', 'Valparaíso', 'Concepción', 'Antofagasta', 'Temuco', 'La Serena'],
  },
  uruguay: {
    first: ['Federico', 'Carolina', 'Ignacio', 'Victoria', 'Rodrigo', 'Lucía', 'Agustín', 'Paula', 'Mauricio', 'Valeria'],
    last: ['Rodríguez', 'Martínez', 'Fernández', 'Bentancur', 'Sosa', 'Silveira', 'Pereira', 'Lacombe', 'Núñez', 'Cardozo'],
    cities: ['Montevideo', 'Salto', 'Paysandú', 'Maldonado', 'Rivera'],
  },
  colombia: {
    first: ['Andrés', 'Laura', 'Juan Pablo', 'Daniela', 'Camilo', 'Manuela', 'Esteban', 'Alejandra', 'Felipe', 'Natalia'],
    last: ['Gómez', 'Restrepo', 'Ospina', 'Vargas', 'Salazar', 'Ramírez', 'Cárdenas', 'Mejía', 'Rincón', 'Londoño'],
    cities: ['Bogotá', 'Medellín', 'Cali', 'Barranquilla', 'Cartagena', 'Bucaramanga'],
  },
  mexico: {
    first: ['Alejandro', 'Ximena', 'Carlos', 'Sofía', 'Diego', 'Fernanda', 'Emiliano', 'Regina', 'Mauricio', 'Andrea'],
    last: ['Hernández', 'García', 'Martínez', 'López', 'González', 'Pérez', 'Sánchez', 'Ramírez', 'Cruz', 'Flores'],
    cities: ['Ciudad de México', 'Guadalajara', 'Monterrey', 'Puebla', 'Tijuana', 'Mérida'],
  },
  peru: {
    first: ['Renato', 'Valeria', 'Alonso', 'Camila', 'Rodrigo', 'Fiorella', 'Sergio', 'Jimena', 'Adrián', 'Luciana'],
    last: ['Quispe', 'Flores', 'Vargas', 'Chávez', 'Mendoza', 'Castillo', 'Ramos', 'Salazar', 'Huamán', 'Paredes'],
    cities: ['Lima', 'Arequipa', 'Trujillo', 'Cusco', 'Piura'],
  },
  espana: {
    first: ['Pablo', 'Lucía', 'Álvaro', 'Carmen', 'Hugo', 'Elena', 'Adrián', 'Marta', 'Javier', 'Claudia'],
    last: ['García', 'Fernández', 'López', 'Martínez', 'Sánchez', 'Navarro', 'Ruiz', 'Moreno', 'Jiménez', 'Ortega'],
    cities: ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Bilbao', 'Málaga'],
  },
  usa: {
    first: ['Liam', 'Emma', 'Noah', 'Olivia', 'Ethan', 'Hannah', 'Mason', 'Grace', 'Caleb', 'Claire', 'Logan', 'Sophia'],
    last: ['Carter', 'Miller', 'Bennett', 'Hayes', 'Sullivan', 'Brooks', 'Turner', 'Parker', 'Mitchell', 'Foster', 'Reed', 'Collins'],
    cities: ['Chicago', 'Austin', 'Miami', 'Boston', 'Denver', 'Seattle', 'Atlanta'],
  },
  canada: {
    first: ['Liam', 'Charlotte', 'Olivier', 'Chloé', 'Noah', 'Émilie', 'Lucas', 'Sophie', 'William', 'Maya'],
    last: ['Tremblay', 'Gagnon', 'Roy', 'MacLeod', 'Campbell', 'Bouchard', 'Wilson', 'Taylor', 'Leblanc', 'Stewart'],
    cities: ['Toronto', 'Montreal', 'Vancouver', 'Ottawa', 'Calgary', 'Quebec'],
  },
  reino_unido: {
    first: ['Oliver', 'Amelia', 'Harry', 'Charlotte', 'George', 'Emily', 'Arthur', 'Eleanor', 'Jack', 'Sophie'],
    last: ['Smith', 'Taylor', 'Williams', 'Brown', 'Davies', 'Evans', 'Wilson', 'Clarke', 'Wright', 'Hughes'],
    cities: ['Londres', 'Mánchester', 'Birmingham', 'Edimburgo', 'Liverpool', 'Bristol'],
  },
  francia: {
    first: ['Lucas', 'Camille', 'Théo', 'Léa', 'Antoine', 'Chloé', 'Hugo', 'Manon', 'Julien', 'Claire'],
    last: ['Martin', 'Bernard', 'Dubois', 'Laurent', 'Moreau', 'Lefèvre', 'Roux', 'Fournier', 'Mercier', 'Dupont'],
    cities: ['París', 'Lyon', 'Marsella', 'Toulouse', 'Burdeos', 'Niza'],
  },
  alemania: {
    first: ['Lukas', 'Hannah', 'Maximilian', 'Lena', 'Jonas', 'Anna', 'Felix', 'Laura', 'Tobias', 'Klara'],
    last: ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Hoffmann', 'Schulz'],
    cities: ['Berlín', 'Múnich', 'Hamburgo', 'Colonia', 'Fráncfort', 'Stuttgart'],
  },
  italia: {
    first: ['Lorenzo', 'Giulia', 'Matteo', 'Sofia', 'Alessandro', 'Chiara', 'Federico', 'Elena', 'Marco', 'Francesca'],
    last: ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Conti'],
    cities: ['Roma', 'Milán', 'Nápoles', 'Turín', 'Bolonia', 'Florencia'],
  },
  portugal: {
    first: ['Diogo', 'Inês', 'Tiago', 'Mariana', 'João', 'Beatriz', 'Duarte', 'Sofia', 'Miguel', 'Leonor'],
    last: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Martins', 'Sousa', 'Almeida', 'Ribeiro'],
    cities: ['Lisboa', 'Oporto', 'Coímbra', 'Braga', 'Faro'],
  },
  japon: {
    first: ['Haruto', 'Yui', 'Ren', 'Aoi', 'Sota', 'Hina', 'Kaito', 'Sakura', 'Takumi', 'Mei'],
    last: ['Sato', 'Suzuki', 'Takahashi', 'Tanaka', 'Watanabe', 'Ito', 'Yamamoto', 'Nakamura', 'Kobayashi', 'Kato'],
    cities: ['Tokio', 'Osaka', 'Kioto', 'Yokohama', 'Nagoya', 'Sapporo'],
  },
  china: {
    first: ['Wei', 'Mei', 'Jun', 'Li', 'Hao', 'Fang', 'Ming', 'Ying', 'Tao', 'Lin'],
    last: ['Wang', 'Li', 'Zhang', 'Liu', 'Chen', 'Yang', 'Huang', 'Zhao', 'Wu', 'Zhou'],
    cities: ['Pekín', 'Shanghái', 'Shenzhen', 'Cantón', 'Chengdu'],
  },
  corea_sur: {
    first: ['Min-jun', 'Seo-yeon', 'Do-yun', 'Ji-woo', 'Ha-jun', 'Soo-jin', 'Ji-hoon', 'Yuna'],
    last: ['Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon'],
    cities: ['Seúl', 'Busan', 'Incheon', 'Daegu', 'Daejeon'],
  },
  india: {
    first: ['Aarav', 'Ananya', 'Rohan', 'Priya', 'Vikram', 'Neha', 'Arjun', 'Kavya', 'Siddharth', 'Meera'],
    last: ['Sharma', 'Patel', 'Verma', 'Gupta', 'Singh', 'Mehta', 'Nair', 'Kapoor', 'Rao', 'Iyer'],
    cities: ['Nueva Delhi', 'Bombay', 'Bangalore', 'Chennai', 'Calcuta'],
  },
  rusia: {
    first: ['Dmitri', 'Anastasia', 'Alexei', 'Ekaterina', 'Ivan', 'Olga', 'Sergei', 'Natalia', 'Nikolai', 'Elena'],
    last: ['Ivanov', 'Smirnov', 'Kuznetsov', 'Popov', 'Sokolov', 'Lebedev', 'Kozlov', 'Novikov', 'Morozov', 'Volkov'],
    cities: ['Moscú', 'San Petersburgo', 'Kazán', 'Novosibirsk', 'Ekaterimburgo'],
  },
  australia: {
    first: ['Jack', 'Chloe', 'Lachlan', 'Ruby', 'Liam', 'Grace', 'Cooper', 'Mia', 'Ethan', 'Zoe'],
    last: ['Smith', 'Jones', 'Williams', 'Brown', 'Wilson', 'Taylor', 'Anderson', 'Walker', 'White', 'Martin'],
    cities: ['Sídney', 'Melbourne', 'Brisbane', 'Perth', 'Adelaida'],
  },
  turquia: {
    first: ['Emre', 'Elif', 'Mehmet', 'Zeynep', 'Kerem', 'Defne', 'Burak', 'Ayşe', 'Can', 'Selin'],
    last: ['Yılmaz', 'Kaya', 'Demir', 'Çelik', 'Şahin', 'Yıldız', 'Aydın', 'Öztürk', 'Arslan', 'Doğan'],
    cities: ['Estambul', 'Ankara', 'Esmirna', 'Bursa', 'Antalya'],
  },
};

const REGION_POOLS: Record<string, NamePool> = {
  latam: {
    first: ['Mateo', 'Valentina', 'Santiago', 'Camila', 'Diego', 'Sofía', 'Andrés', 'Lucía', 'Gabriel', 'Daniela'],
    last: ['Gómez', 'Rodríguez', 'Mendoza', 'Vargas', 'Morales', 'Castro', 'Herrera', 'Rojas', 'Silva', 'Ortega'],
  },
  norteamerica: {
    first: ['Liam', 'Emma', 'Noah', 'Olivia', 'Ethan', 'Claire', 'Logan', 'Sophia'],
    last: ['Carter', 'Miller', 'Bennett', 'Hayes', 'Brooks', 'Parker', 'Reed', 'Collins'],
  },
  europa: {
    first: ['Lukas', 'Sofia', 'Marco', 'Elena', 'Hugo', 'Clara', 'Julian', 'Camille'],
    last: ['Weber', 'Moretti', 'Laurent', 'Novak', 'Keller', 'Vandenberg', 'Rossi', 'Fischer'],
  },
  asia: {
    first: ['Kenji', 'Min-ji', 'Arjun', 'Lin', 'Tariq', 'Sora', 'Nadia', 'Rohan'],
    last: ['Tanaka', 'Kim', 'Patel', 'Chen', 'Nguyen', 'Rahman', 'Sato', 'Lim'],
  },
  africa: {
    first: ['Kwame', 'Amina', 'Chidi', 'Zainab', 'Tariq', 'Nia', 'Kofi', 'Fatima'],
    last: ['Mensah', 'Diallo', 'Okafor', 'Ndlovu', 'Traoré', 'Bello', 'Kamau', 'Toure'],
  },
  medio_oriente: {
    first: ['Omar', 'Layla', 'Tariq', 'Noor', 'Youssef', 'Salma', 'Karim', 'Yasmin'],
    last: ['Al-Mansoor', 'Haddad', 'Farouk', 'Nassar', 'Khoury', 'Saleh', 'Darwish', 'Zayd'],
  },
  oceania: {
    first: ['Lachlan', 'Ruby', 'Jack', 'Talia', 'Cooper', 'Mia', 'Liam', 'Hana'],
    last: ['Wilson', 'Taylor', 'Walker', 'Ngata', 'Brown', 'Reid', 'Martin', 'White'],
  },
};

const FALLBACK_CITIES = [
  'Capital Federal', 'Puerto Norte', 'San Martín', 'Villa Central',
  'Costa Sur', 'Ciudad Nueva', 'Santa Fe', 'San Isidro',
];

const STRATEGIES: StrategyPath[] = [
  'partido_existente',
  'partido_propio',
  'outsider_viral',
  'causa_social',
];

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function randomAge(): number {
  return 28 + Math.floor(Math.random() * 36); // 28 to 63
}

function getPoolForCountry(country: CountryConfig): NamePool {
  if (COUNTRY_PROFILES[country.id]) return COUNTRY_PROFILES[country.id];
  const reg = (country as CountryConfig & { region?: string }).region;
  if (reg && REGION_POOLS[reg]) return REGION_POOLS[reg];
  return REGION_POOLS.latam;
}

function randomCityForCountry(country: CountryConfig): string {
  const pool = getPoolForCountry(country);
  if (pool.cities && pool.cities.length > 0) return pickRandom(pool.cities);
  return pickRandom(FALLBACK_CITIES);
}

function randomNameForCountry(country: CountryConfig): string {
  const pool = getPoolForCountry(country);
  return `${pickRandom(pool.first)} ${pickRandom(pool.last)}`;
}

export const SetupWizard: React.FC<SetupWizardProps> = ({ onStartGame }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1
  const [selectedCountryId, setSelectedCountryId] = useState<string>('argentina');
  const [countrySearch, setCountrySearch] = useState('');
  const [isCreatingCustom, setIsCreatingCustom] = useState(false);
  const [customName, setCustomName] = useState('República del Sur');
  const customFlag = '🏛️';
  const [customCurrency, setCustomCurrency] = useState('SUR');
  const [customSystem, setCustomSystem] = useState<ElectoralSystem>('ballotage');
  const [customEcon, setCustomEcon] = useState<'crisis' | 'estable' | 'crecimiento'>('crisis');
  const [customParties, setCustomParties] = useState<[string, string, string]>([
    'Frente Renovador',
    'Alianza Liberal',
    'Movimiento Federal',
  ]);
  const [customCountryObj, setCustomCountryObj] = useState<CountryConfig | null>(null);

  const [difficulty, setDifficulty] = useState<DifficultyMode>('dinamico');
  const [tone, setTone] = useState<ToneMode>('periodistico');

  // Step 3 (randomized on every new game)
  const initialCountry = ALL_WORLD_COUNTRIES.find((c) => c.id === 'argentina') || ALL_WORLD_COUNTRIES[0];
  const [name, setName] = useState(() => randomNameForCountry(initialCountry));
  const [nameEditedManually, setNameEditedManually] = useState(false);
  const [age, setAge] = useState(() => randomAge());
  const [city, setCity] = useState(() => randomCityForCountry(initialCountry));
  const [cityEditedManually, setCityEditedManually] = useState(false);
  const [profession, setProfession] = useState<Profession>(() => pickRandom(PROFESSIONS).id);
  const [ideology, setIdeology] = useState<Ideology>(() => pickRandom(IDEOLOGIES).id);
  const [strategy, setStrategy] = useState<StrategyPath>(() => pickRandom(STRATEGIES));
  const [partyId, setPartyId] = useState<string>(() => pickRandom(initialCountry.parties).id);

  const randomizeProfile = (country: CountryConfig) => {
    setName(randomNameForCountry(country));
    setNameEditedManually(false);
    setAge(randomAge());
    setCity(randomCityForCountry(country));
    setCityEditedManually(false);
    setProfession(pickRandom(PROFESSIONS).id);
    setIdeology(pickRandom(IDEOLOGIES).id);
    setStrategy(pickRandom(STRATEGIES));
    setPartyId(pickRandom(country.parties).id);
  };

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return ALL_WORLD_COUNTRIES;
    return ALL_WORLD_COUNTRIES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.currency.toLowerCase().includes(q)
    );
  }, [countrySearch]);

  const activeCountry: CountryConfig = isCreatingCustom && customCountryObj
    ? customCountryObj
    : ALL_WORLD_COUNTRIES.find((c) => c.id === selectedCountryId) || ALL_WORLD_COUNTRIES[0];

  const goStep2 = () => {
    if (isCreatingCustom) {
      const built = createCustomCountry({
        name: customName,
        flag: customFlag,
        currency: customCurrency,
        startYear: 2026,
        electoralSystem: customSystem,
        economicPreset: customEcon,
        partyNames: customParties,
      });
      setCustomCountryObj(built);
      setPartyId(pickRandom(built.parties).id);
      if (!nameEditedManually) setName(randomNameForCountry(built));
      if (!cityEditedManually) setCity(pickRandom(FALLBACK_CITIES));
    } else {
      const c = ALL_WORLD_COUNTRIES.find((x) => x.id === selectedCountryId) || ALL_WORLD_COUNTRIES[0];
      setPartyId(pickRandom(c.parties).id);
      if (!nameEditedManually) setName(randomNameForCountry(c));
      if (!cityEditedManually) setCity(randomCityForCountry(c));
    }
    setStep(2);
  };

  const handleLaunch = () => {
    const chosenParty = activeCountry.parties.find((p) => p.id === partyId);
    const partyName =
      strategy === 'partido_existente' && chosenParty
        ? chosenParty.name
        : strategy === 'partido_propio'
        ? `Movimiento ${name.split(' ')[0] || 'Nuevo'}`
        : strategy === 'causa_social'
        ? 'Frente Vecinal / Gremial'
        : 'Independiente / Outsider';

    onStartGame(activeCountry, difficulty, tone, {
      name: name.trim() || 'Candidato/a',
      age,
      city: city.trim() || 'Capital',
      profession,
      ideology,
      strategy,
      partyId: strategy === 'partido_existente' ? partyId : null,
      partyName,
      currentRole: 'Militante / Figura Emergente',
    });
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-4 py-10">
      {/* Header */}
      <div className="mb-8 text-center">
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1 text-xs font-medium text-emerald-400">
          <Sparkles className="h-3.5 w-3.5" />
          Simulador Político por Turnos
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          El Candidato
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          Empezás sin nada. Construí poder, ganá las elecciones y sobreviví en el sillón presidencial.
        </p>
      </div>

      {/* Step Indicator */}
      <div className="mb-6 flex items-center justify-center gap-2 text-xs font-medium">
        {[
          { n: 1, label: '1. País y Ritmo' },
          { n: 2, label: '2. Mapa Político' },
          { n: 3, label: '3. Tu Perfil' },
        ].map((item) => (
          <div
            key={item.n}
            className={`rounded-full px-3 py-1 transition ${
              step === item.n
                ? 'bg-emerald-500 text-zinc-950 font-semibold'
                : step > item.n
                ? 'bg-zinc-800 text-emerald-400'
                : 'bg-zinc-900 text-zinc-500'
            }`}
          >
            {item.label}
          </div>
        ))}
      </div>

      {/* Card */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 shadow-xl backdrop-blur">
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  <Globe2 className="h-4 w-4 text-emerald-400" />
                  Elegí cualquier país del mundo ({ALL_WORLD_COUNTRIES.length}) o inventá uno
                </label>
                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    value={countrySearch}
                    onChange={(e) => setCountrySearch(e.target.value)}
                    placeholder="Buscar país..."
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 pr-3 pl-8 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                <button
                  onClick={() => setIsCreatingCustom(true)}
                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                    isCreatingCustom
                      ? 'border-emerald-500 bg-emerald-500/10 text-white'
                      : 'border-dashed border-zinc-700 bg-zinc-950/40 text-zinc-400 hover:border-zinc-500'
                  }`}
                >
                  <Plus className="h-5 w-5 shrink-0 text-emerald-400" />
                  <div>
                    <div className="text-xs font-semibold">Inventar País</div>
                    <div className="text-[10px] text-zinc-500">Reglas propias</div>
                  </div>
                </button>

                {filteredCountries.map((c) => {
                  const active = !isCreatingCustom && selectedCountryId === c.id;
                  return (
                    <button
                      key={c.id}
                      onClick={() => {
                        setIsCreatingCustom(false);
                        setSelectedCountryId(c.id);
                      }}
                      className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/10 text-white'
                          : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      <span className="text-xl">{c.flag}</span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold">{c.name}</div>
                        <div className="text-[10px] text-zinc-500">{c.startYear} · {c.currency}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {isCreatingCustom && (
              <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs text-zinc-400">Nombre del país</label>
                    <input
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-zinc-400">Moneda (ej. USD)</label>
                    <input
                      value={customCurrency}
                      onChange={(e) => setCustomCurrency(e.target.value)}
                      maxLength={5}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-zinc-400">Sistema Electoral</label>
                    <select
                      value={customSystem}
                      onChange={(e) => setCustomSystem(e.target.value as ElectoralSystem)}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="ballotage">Ballotage (2da vuelta)</option>
                      <option value="mayoria_simple">Mayoría Simple (1 vuelta)</option>
                      <option value="parlamentario">Parlamentario (Investidura)</option>
                      <option value="colegio_electoral">Colegio Electoral</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-zinc-400">Economía Inicial</label>
                    <select
                      value={customEcon}
                      onChange={(e) => setCustomEcon(e.target.value as 'crisis' | 'estable' | 'crecimiento')}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="crisis">En Crisis (alta inflación/tensión)</option>
                      <option value="estable">Estable (equilibrio moderado)</option>
                      <option value="crecimiento">En Crecimiento</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-zinc-400">3 Partidos principales</label>
                  <div className="grid grid-cols-3 gap-2">
                    {customParties.map((p, idx) => (
                      <input
                        key={idx}
                        value={p}
                        onChange={(e) => {
                          const next = [...customParties] as [string, string, string];
                          next[idx] = e.target.value;
                          setCustomParties(next);
                        }}
                        className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Duración / Dificultad */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Duración y Ritmo
                </label>
                <div className="space-y-2">
                  <button
                    onClick={() => setDifficulty('dinamico')}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      difficulty === 'dinamico'
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                    }`}
                  >
                    <div className="text-sm font-semibold text-white">Dinámico (10-15 min)</div>
                    <div className="text-xs text-zinc-400">Onda El Ídolo: progresión ágil, mismas reglas.</div>
                  </button>
                  <button
                    onClick={() => setDifficulty('realista')}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      difficulty === 'realista'
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                    }`}
                  >
                    <div className="text-sm font-semibold text-white">Realista (Campaña Larga)</div>
                    <div className="text-xs text-zinc-400">Lento, duro, lleno de trabas y desgaste.</div>
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Tono Narrativo
                </label>
                <div className="space-y-2">
                  <button
                    onClick={() => setTone('periodistico')}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      tone === 'periodistico'
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                    }`}
                  >
                    <div className="text-sm font-semibold text-white">Sobrio / Periodístico</div>
                    <div className="text-xs text-zinc-400">Crónica política directa y analítica.</div>
                  </button>
                  <button
                    onClick={() => setTone('dramatico')}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      tone === 'dramatico'
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                    }`}
                  >
                    <div className="text-sm font-semibold text-white">Dramático / Cinematográfico</div>
                    <div className="text-xs text-zinc-400">Más tensión, clima de rosca y épica.</div>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={goStep2}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
              >
                Ver Mapa Político
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="flex items-start justify-between border-b border-zinc-800 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  {activeCountry.flag} {activeCountry.name} ({activeCountry.startYear})
                </h2>
                <p className="text-xs text-zinc-400">{activeCountry.electoralSystemLabel}</p>
              </div>
              <div className="text-right text-xs text-zinc-400">
                <div>Inflación: <strong className="text-zinc-200">{activeCountry.initialEconomy.inflation}%</strong></div>
                <div>Desempleo: <strong className="text-zinc-200">{activeCountry.initialEconomy.unemployment}%</strong></div>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-zinc-300">{activeCountry.contextSummary}</p>

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Fuerzas Políticas Relevantes
              </h3>
              {activeCountry.parties.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5"
                >
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="text-sm font-semibold text-white">{p.name}</span>
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                        {p.ideology}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                      <span>Base: {p.baseSupport}%</span>
                      <span>·</span>
                      <span>Bancas: {p.seatShare}%</span>
                      <span>·</span>
                      <span className="capitalize">Acceso: {p.openness}</span>
                    </div>
                  </div>
                  <p className="text-xs text-zinc-400">{p.description}</p>
                </div>
              ))}
            </div>

            <div className="flex justify-between pt-2">
              <button
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
              >
                <ArrowLeft className="h-4 w-4" />
                Volver
              </button>
              <button
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
              >
                Crear mi Personaje
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-emerald-400" />
                <h2 className="text-base font-bold text-white">Tu Punto de Partida</h2>
              </div>
              <button
                type="button"
                onClick={() => randomizeProfile(activeCountry)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-emerald-400 transition hover:border-emerald-500 hover:bg-emerald-500/10"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Aleatorio
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label className="mb-1 block text-xs text-zinc-400">Nombre y Apellido</label>
                <input
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setNameEditedManually(true);
                  }}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Edad</label>
                <input
                  type="number"
                  min={21}
                  max={80}
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Ciudad / Provincia</label>
                <input
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setCityEditedManually(true);
                  }}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Profesión / Actividad</label>
                <select
                  value={profession}
                  onChange={(e) => setProfession(e.target.value as Profession)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  {PROFESSIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} — {p.desc}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Ideología Personal</label>
                <select
                  value={ideology}
                  onChange={(e) => setIdeology(e.target.value as Ideology)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  {IDEOLOGIES.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Estrategia de Ascenso
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  { id: 'partido_existente', label: 'Escalar en un partido del mapa', desc: 'Arrancás desde abajo dentro de una estructura.' },
                  { id: 'partido_propio', label: 'Fundar partido propio', desc: 'Libertad total, pero cuesta el doble construir aparato.' },
                  { id: 'outsider_viral', label: 'Outsider viral / Medios', desc: 'Crecés rápido en redes, frágil en territorio.' },
                  { id: 'causa_social', label: 'Causa vecinal / gremial', desc: 'Base territorial sólida, menos llegada a grandes medios.' },
                ].map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setStrategy(s.id as StrategyPath)}
                    className={`rounded-xl border p-3 text-left transition ${
                      strategy === s.id
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                    }`}
                  >
                    <div className="text-sm font-medium text-white">{s.label}</div>
                    <div className="text-[11px] text-zinc-400">{s.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {strategy === 'partido_existente' && (
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Elegí tu partido inicial</label>
                <select
                  value={partyId}
                  onChange={(e) => setPartyId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  {activeCountry.parties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.ideology} · acceso {p.openness})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex justify-between pt-2">
              <button
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
              >
                <ArrowLeft className="h-4 w-4" />
                Volver
              </button>
              <button
                onClick={handleLaunch}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
              >
                Arrancar Turno 1
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
