/**
 * The name of the city nearest to a position, from a built-in list. Nothing about where the person is leaves the browser:
 * no map service is asked. Towns that are not in the list show the nearest one that is, so add them here if needed.
 */
const CITIES: [string, number, number][] = [
  // Telangana
  ["Hyderabad", 17.385, 78.487], ["Warangal", 17.969, 79.594], ["Nizamabad", 18.672, 78.094], ["Karimnagar", 18.439, 79.129], ["Khammam", 17.247, 80.151], ["Mahbubnagar", 16.749, 77.987],
  ["Nalgonda", 17.054, 79.267], ["Adilabad", 19.664, 78.532], ["Suryapet", 17.141, 79.624], ["Siddipet", 18.102, 78.852], ["Miryalaguda", 16.872, 79.563], ["Ramagundam", 18.756, 79.475],
  ["Mancherial", 18.871, 79.444], ["Jagtial", 18.795, 78.913], ["Kamareddy", 18.321, 78.337], ["Sangareddy", 17.629, 78.092], ["Medak", 18.046, 78.263], ["Vikarabad", 17.338, 77.904],
  ["Jangaon", 17.724, 79.152], ["Bhongir", 17.515, 78.889], ["Kothagudem", 17.551, 80.618], ["Mahabubabad", 17.598, 80.002], ["Wanaparthy", 16.362, 78.062], ["Gadwal", 16.235, 77.8],
  // Andhra Pradesh
  ["Visakhapatnam", 17.687, 83.218], ["Vijayawada", 16.506, 80.648], ["Guntur", 16.307, 80.437], ["Nellore", 14.443, 79.987], ["Kurnool", 15.828, 78.037], ["Tirupati", 13.629, 79.419],
  ["Rajahmundry", 17.0, 81.804], ["Kakinada", 16.989, 82.247], ["Kadapa", 14.467, 78.824], ["Anantapur", 14.682, 77.601], ["Eluru", 16.711, 81.095], ["Ongole", 15.506, 80.045],
  ["Vizianagaram", 18.107, 83.395], ["Srikakulam", 18.297, 83.897], ["Machilipatnam", 16.187, 81.139], ["Chittoor", 13.217, 79.1], ["Nandyal", 15.478, 78.484], ["Proddatur", 14.75, 78.548],
  ["Hindupur", 13.828, 77.491], ["Bhimavaram", 16.544, 81.521], ["Tenali", 16.243, 80.64], ["Narasaraopet", 16.235, 80.05], ["Amaravati", 16.573, 80.358], ["Madanapalle", 13.55, 78.503],
  // the rest of India
  ["Bengaluru", 12.972, 77.595], ["Mysuru", 12.296, 76.639], ["Mangaluru", 12.914, 74.856], ["Hubballi", 15.365, 75.124], ["Belagavi", 15.85, 74.498], ["Kalaburagi", 17.33, 76.834], ["Ballari", 15.139, 76.921], ["Davanagere", 14.464, 75.922], ["Raichur", 16.212, 77.356], ["Bidar", 17.913, 77.52], ["Shivamogga", 13.93, 75.568], ["Tumakuru", 13.34, 77.101],
  ["Chennai", 13.083, 80.271], ["Coimbatore", 11.017, 76.956], ["Madurai", 9.925, 78.12], ["Tiruchirappalli", 10.791, 78.705], ["Salem", 11.664, 78.146], ["Tirunelveli", 8.714, 77.757], ["Vellore", 12.916, 79.132], ["Erode", 11.341, 77.717], ["Thanjavur", 10.787, 79.138], ["Puducherry", 11.942, 79.808],
  ["Kochi", 9.931, 76.267], ["Thiruvananthapuram", 8.524, 76.936], ["Kozhikode", 11.259, 75.78], ["Thrissur", 10.528, 76.214], ["Kollam", 8.893, 76.614], ["Kannur", 11.875, 75.37],
  ["Mumbai", 19.076, 72.878], ["Pune", 18.52, 73.857], ["Nagpur", 21.146, 79.088], ["Nashik", 19.998, 73.79], ["Chhatrapati Sambhajinagar", 19.877, 75.343], ["Solapur", 17.66, 75.906], ["Kolhapur", 16.705, 74.243], ["Amravati", 20.937, 77.78], ["Nanded", 19.138, 77.321], ["Latur", 18.409, 76.56], ["Panaji", 15.491, 73.828],
  ["Ahmedabad", 23.023, 72.571], ["Surat", 21.17, 72.831], ["Vadodara", 22.307, 73.181], ["Rajkot", 22.304, 70.802], ["Bhavnagar", 21.764, 72.152],
  ["Delhi", 28.614, 77.209], ["Gurugram", 28.459, 77.027], ["Noida", 28.536, 77.391], ["Faridabad", 28.408, 77.318], ["Chandigarh", 30.733, 76.779], ["Ludhiana", 30.901, 75.857], ["Amritsar", 31.634, 74.872], ["Jalandhar", 31.326, 75.576], ["Ambala", 30.378, 76.776], ["Rohtak", 28.895, 76.607], ["Hisar", 29.149, 75.722],
  ["Jaipur", 26.912, 75.787], ["Jodhpur", 26.239, 73.024], ["Udaipur", 24.585, 73.712], ["Kota", 25.214, 75.865], ["Ajmer", 26.45, 74.64], ["Bikaner", 28.022, 73.312],
  ["Lucknow", 26.847, 80.946], ["Kanpur", 26.45, 80.332], ["Agra", 27.177, 78.008], ["Varanasi", 25.318, 82.974], ["Prayagraj", 25.436, 81.846], ["Meerut", 28.984, 77.706], ["Bareilly", 28.367, 79.43], ["Gorakhpur", 26.761, 83.373], ["Jhansi", 25.448, 78.568], ["Aligarh", 27.898, 78.088],
  ["Dehradun", 30.316, 78.032], ["Shimla", 31.105, 77.173], ["Jammu", 32.727, 74.857], ["Srinagar", 34.084, 74.797], ["Leh", 34.153, 77.577],
  ["Bhopal", 23.26, 77.413], ["Indore", 22.72, 75.858], ["Gwalior", 26.218, 78.183], ["Jabalpur", 23.182, 79.987], ["Ujjain", 23.179, 75.785], ["Raipur", 21.251, 81.63], ["Bilaspur", 22.08, 82.15], ["Jagdalpur", 19.074, 82.008],
  ["Kolkata", 22.573, 88.364], ["Durgapur", 23.52, 87.312], ["Siliguri", 26.727, 88.395], ["Bhubaneswar", 20.296, 85.825], ["Cuttack", 20.463, 85.883], ["Rourkela", 22.26, 84.854], ["Sambalpur", 21.467, 83.981], ["Berhampur", 19.315, 84.794],
  ["Patna", 25.594, 85.138], ["Gaya", 24.795, 85.0], ["Muzaffarpur", 26.12, 85.391], ["Bhagalpur", 25.244, 86.972], ["Ranchi", 23.344, 85.31], ["Jamshedpur", 22.805, 86.203], ["Dhanbad", 23.796, 86.43],
  ["Guwahati", 26.144, 91.736], ["Dibrugarh", 27.473, 94.912], ["Silchar", 24.833, 92.779], ["Shillong", 25.579, 91.893], ["Agartala", 23.831, 91.287], ["Imphal", 24.817, 93.937], ["Aizawl", 23.727, 92.718], ["Kohima", 25.675, 94.108], ["Itanagar", 27.084, 93.605], ["Gangtok", 27.339, 88.607], ["Port Blair", 11.623, 92.727],
];

/** null when the position is more than 150 km from every city in the list (outside India, for instance). */
export function nearestCity(lat: number, lon: number): string | null {
  let best: string | null = null;
  let least = 150;
  for (const [name, a, b] of CITIES) {
    const km = 111 * Math.hypot(lat - a, (lon - b) * Math.cos((lat * Math.PI) / 180));
    if (km < least) { least = km; best = name; }
  }
  return best;
}
