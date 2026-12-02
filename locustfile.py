from locust import HttpUser, between, events
from itertools import count
from threading import Lock


# =====================================================
# SIMULATED CONSUMER DATA
# =====================================================

FIRST_NAMES = [
    "John",
    "Mary",
    "Peter",
    "Grace",
    "Brian",
    "Jane",
    "David",
    "Mercy",
    "Kevin",
    "Faith",
    "James",
    "Ann",
    "Michael",
    "Esther",
    "Daniel",
    "Lucy",
    "Samuel",
    "Ruth",
    "Joseph",
    "Joy",
    "Patrick",
    "Cynthia",
    "George",
    "Susan",
    "Dennis",
]

LAST_NAMES = [
    "Mwangi",
    "Wanjiku",
    "Kamau",
    "Njeri",
    "Kiptoo",
    "Otieno",
    "Mutua",
    "Achieng",
    "Maina",
    "Kariuki",
    "Chebet",
    "Njoroge",
    "Omondi",
    "Wambui",
    "Kimani",
    "Muthoni",
    "Wafula",
    "Nyambura",
    "Kiplagat",
    "Ouma",
]

COMPANIES = [
    "Smart Fibre Solutions",
    "Digital Connect Ltd",
    "Swift Networks",
    "Prime Fibre Services",
    "FastLink Communications",
    "Metro Internet Services",
    "SkyNet Solutions",
    "EastLink Communications",
    "Bright Network Services",
    "NextGen Fibre Ltd",
]

LOCATIONS = [
    "Nairobi",
    "Nyeri",
    "Nakuru",
    "Meru",
    "Kisumu",
    "Mombasa",
    "Eldoret",
    "Thika",
    "Machakos",
    "Karatina",
    "Nyahururu",
]


# =====================================================
# UNIQUE CONSUMER NUMBER GENERATOR
# =====================================================

consumer_counter = count(1)
counter_lock = Lock()


def get_consumer_number():
    with counter_lock:
        return next(consumer_counter)


# =====================================================
# LOCUST USER
# =====================================================


class FibreConsumer(HttpUser):
    # Wait between requests
    wait_time = between(5, 10)

    # Each simulated user registers once
    def on_start(self):

        number = get_consumer_number()

        first = FIRST_NAMES[(number - 1) % len(FIRST_NAMES)]

        last = LAST_NAMES[((number - 1) // len(FIRST_NAMES)) % len(LAST_NAMES)]

        consumer_name = f"{first} {last} {number:04d}"

        company = COMPANIES[(number - 1) % len(COMPANIES)]

        location = LOCATIONS[(number - 1) % len(LOCATIONS)]

        # Clearly synthetic contact identifiers
        phone = f"SIM-{number:07d}"

        email = f"locust-client-{number:04d}@example.com"

        consumer_data = {
            "name": consumer_name,
            "company": company,
            "phone": phone,
            "email": email,
            "location": location,
        }

        # Register consumer in MySQL through Node.js API
        with self.client.post(
            "/api/clients",
            json=consumer_data,
            name="/api/clients [register consumer]",
            catch_response=True,
        ) as response:
            if response.status_code == 201:
                response.success()

                print(f"SUCCESS: Registered {consumer_name}")

            else:
                response.failure(
                    f"Registration failed for "
                    f"{consumer_name}. "
                    f"Status: {response.status_code}. "
                    f"Response: {response.text}"
                )

    # No repeated database registration
    @events.init.add_listener
    def on_locust_init(environment, **kwargs):
        print("Fibre Consumer Simulation Initialized")
