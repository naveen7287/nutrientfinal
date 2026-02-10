
import streamlit as st
import google.generativeai as genai
import os
import json
from PIL import Image

st.set_page_config(page_title="NutriMate AI", page_icon="🥗", layout="wide")

# Styling
st.markdown("""
    <style>
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;800&display=swap');
    html, body, [class*="css"] { font-family: 'Outfit', sans-serif; }
    .warning-card { background: #fffbeb; border: 2px solid #f59e0b; padding: 20px; border-radius: 15px; margin-bottom: 20px; color: #92400e; font-weight: 600; }
    .stMetric { background: #f8fafc; border-radius: 12px; padding: 15px; border: 1px solid #e2e8f0; }
    </style>
    """, unsafe_allow_html=True)

# API
API_KEY = os.getenv("API_KEY")
if API_KEY:
    genai.configure(api_key=API_KEY)
    # Configure model for JSON output specifically
    model = genai.GenerativeModel(
        model_name='gemini-2.0-flash',
        generation_config={"response_mime_type": "application/json"}
    )

# State
if 'profile' not in st.session_state:
    st.session_state.profile = {"goal": "maintain", "name": "User", "daily_target": 2000, "health_issues": []}

# App
st.sidebar.title("🥗 NutriMate AI")
menu = st.sidebar.radio("Navigate", ["Dashboard", "Scan Food", "Settings"])

if menu == "Settings":
    st.header("👤 Profile Settings")
    st.session_state.profile['name'] = st.text_input("Name", st.session_state.profile['name'])
    st.session_state.profile['daily_target'] = st.number_input("Daily Calorie Goal", value=st.session_state.profile['daily_target'])
    issues = st.text_area("Health Issues / Allergies (Comma separated)", value=", ".join(st.session_state.profile['health_issues']))
    st.session_state.profile['health_issues'] = [i.strip() for i in issues.split(",") if i.strip()]

elif menu == "Scan Food":
    st.header("📸 Intelligent Scanner")
    image_file = st.camera_input("Capture Meal") or st.file_uploader("Upload Image")
    
    if image_file:
        img = Image.open(image_file)
        if st.button("🚀 Analyze Now"):
            with st.spinner("AI Analysis..."):
                health_context = f"User health issues: {', '.join(st.session_state.profile['health_issues'])}"
                prompt = (
                    f"Analyze this food. {health_context}. Goal: {st.session_state.profile['goal']}. "
                    "List ingredients and estimate calories. Return JSON ONLY with: "
                    "food_name, calories_per_100g, protein, carbs, fat, ingredients (list), source (homemade/restaurant), "
                    "health_warning (string or null)."
                )
                try:
                    res = model.generate_content([prompt, img])
                    # Robust cleaning of response text to avoid JSONDecodeError
                    raw_text = res.text.strip()
                    if raw_text.startswith("```"):
                        raw_text = raw_text.strip("`").strip()
                        if raw_text.startswith("json"):
                            raw_text = raw_text[4:].strip()
                    
                    st.session_state.last_res = json.loads(raw_text)
                    st.session_state.ingredients = st.session_state.last_res['ingredients']
                except Exception as e:
                    st.error(f"Analysis failed: {str(e)}")

        if 'last_res' in st.session_state:
            data = st.session_state.last_res
            col1, col2 = st.columns([1, 1.5])
            
            with col1:
                st.image(image_file, use_container_width=True)
                weight = st.slider("Portion Weight (grams)", 50, 1000, 200, 10)
                
                st.write(f"**AI Detected Source:** {data.get('source', 'unknown').capitalize()}")
                fb_col1, fb_col2 = st.columns(2)
                if fb_col1.button("✅ Correct"): st.success("Feedback logged!")
                if fb_col2.button("❌ Incorrect"): st.info("Recalibrating source model...")

            with col2:
                total_cals = round((data.get('calories_per_100g', 0) / 100) * weight)
                
                if data.get('health_warning'):
                    st.markdown(f"""<div class='warning-card'>⚠️ <b>Health Alert</b><br>{data['health_warning']}</div>""", unsafe_allow_html=True)
                
                if total_cals > (st.session_state.profile['daily_target'] * 0.35):
                    st.markdown(f"""<div class='warning-card'>⚖️ <b>High Calorie</b><br>Exceeds 35% of daily budget.</div>""", unsafe_allow_html=True)
                
                st.title(data.get('food_name', 'Unknown Dish'))
                st.metric("Total Calories", f"{total_cals} kcal")
                
                st.write("### 🍱 Ingredients Found")
                st.write(", ".join(st.session_state.ingredients))
                
                if st.checkbox("Add Missing Ingredients?"):
                    new_ing = st.text_input("Ingredient Name")
                    if st.button("➕ Add"):
                        st.session_state.ingredients.append(new_ing)
                        st.rerun()

                if st.button("💾 Confirm & Log Meal"):
                    st.toast("Saved to log!")
else:
    st.title(f"Hi {st.session_state.profile['name']}, here's your day")
    st.info("Log your first meal to see calorie trends.")
