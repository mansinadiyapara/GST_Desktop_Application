import random
import string
import requests

B = "http://127.0.0.1:8000/api"
S = "".join(random.choices(string.digits, k=5))


def show(label, r, expect):
    ok = "PASS" if r.status_code == expect else "FAIL"
    print(f"{ok}  {label}: got {r.status_code}, expected {expect}")
    if r.status_code != expect:
        print("     body:", r.text[:500])
        raise SystemExit(1)
    return r


def H(token, company=None):
    h = {"Authorization": f"Bearer {token}"}
    if company:
        h["X-Company-ID"] = str(company)
    return h


# 1. main admin signs up
r = show("signup main admin", requests.post(f"{B}/auth/signup/", json={
    "username": f"admin1_{S}", "email": f"admin1_{S}@test.com",
    "password": "Admin@12345"}), 201)
admin = r.json()["access"]

# 2. main admin creates a company
r = show("admin creates company", requests.post(f"{B}/companies/", headers=H(admin), json={
    "company_name": f"Test Co {S}", "gstin": f"24ABCDE{S}F1Z"}), 201)
company_id = r.json()["id"]

# 3. main admin creates a sub admin with limited permissions
show("admin creates sub admin", requests.post(f"{B}/users/", headers=H(admin), json={
    "username": f"sub1_{S}", "email": f"sub1_{S}@test.com", "password": "Sub@123456",
    "companies": [company_id],
    "module_permissions": {"company": ["view"], "item": ["view", "add"]}}), 201)

# 4. sub admin logs in
r = show("sub admin login", requests.post(f"{B}/auth/login/", json={
    "email": f"sub1_{S}@test.com", "password": "Sub@123456"}), 200)
sub = r.json()["access"]

# 5. sub admin sees the assigned company
r = show("sub admin lists companies", requests.get(f"{B}/companies/", headers=H(sub)), 200)
print("     companies seen:", [c["company_name"] for c in r.json()])

# 6. sub admin must NOT create a company
show("sub admin creates company (blocked)", requests.post(f"{B}/companies/", headers=H(sub), json={
    "company_name": "Hack Co", "gstin": f"24ZZZZZ{S}Z1Z"}), 403)

# 7. sub admin must NOT create users (no 'add' on users)
show("sub admin creates user (blocked)", requests.post(f"{B}/users/", headers=H(sub), json={
    "username": f"sub2_{S}", "email": f"sub2_{S}@test.com", "password": "Sub@123456",
    "module_permissions": {"item": ["delete"]}}), 403)

# 8. a second main admin must NOT see admin1's company
r = show("signup admin2", requests.post(f"{B}/auth/signup/", json={
    "username": f"admin2_{S}", "email": f"admin2_{S}@test.com",
    "password": "Admin@12345"}), 201)
admin2 = r.json()["access"]
r = show("admin2 lists companies", requests.get(f"{B}/companies/", headers=H(admin2)), 200)
print("     companies seen by admin2 (should be empty):", r.json())

# 9. admin2 must NOT open admin1's company via header
show("admin2 uses admin1 company header (blocked)",
     requests.get(f"{B}/items/", headers=H(admin2, company_id)), 403)

print("\nAll checks passed.")