import OpenAI from "openai";
import asyncHandler from "../utils/asyncHandler.js";
import recipeModel from "../models/recipeModel.js";

// Groq exposes an OpenAI-compatible API, so the OpenAI SDK works with a different baseURL
const groq = new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: "https://api.groq.com/openai/v1",
});
const GROQ_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const suggestPlan = asyncHandler(async (req, res) => {
    const { days, mealsPerDay, preferences } = req.body;

    // We can fetch approved recipes to feed to the AI to choose from
    const recipes = await recipeModel.find({ status: 'Approved' }).select('title description prepTime ingredients');
    const recipeContext = recipes.map(r => ({ id: r._id, title: r.title, prepTime: r.prepTime, ingredients: r.ingredients.map(i=>i.name) }));

    const prompt = `
    You are an expert AI meal planner. Create a ${days}-day meal plan with ${mealsPerDay} meals per day.
    User Preferences: ${JSON.stringify(preferences || {})}
    If the user has a "budget" greater than 0, prioritize recipes with fewer, common, or cheaper ingredients to stay under the weekly budget of ${preferences?.budget} BDT.
    If the user has "dietaryRestrictions", strictly select recipes that do not violate these restrictions based on their ingredients list.
    
    Available Recipes (use the exact IDs): ${JSON.stringify(recipeContext)}
    
    Output JSON exactly matching this structure:
    {
      "plan": [
        {
          "date": "2024-10-01",
          "mealType": "Breakfast",
          "recipeId": "60d5ecb..."
        }
      ]
    }
    `;

    try {
        const response = await groq.chat.completions.create({
            model: GROQ_MODEL,
            messages: [{ role: "system", content: prompt }],
            response_format: { type: "json_object" }
        });

        const content = response.choices[0].message.content;
        const parsedData = JSON.parse(content);

        res.json({ success: true, plan: parsedData.plan });
    } catch (error) {
        console.error("Groq Error:", error);
        res.status(500).json({ success: false, message: "AI generation failed. Fallback would run here." });
    }
});

const suggestVariety = asyncHandler(async (req, res) => {
    // Similar implementation
    res.json({ success: true, message: "Variety suggested" });
});

const refinePlan = asyncHandler(async (req, res) => {
    const { schedule, prompt: userPrompt, preferences } = req.body;

    const recipes = await recipeModel.find({ status: 'Approved' }).select('title description prepTime ingredients');
    const recipeContext = recipes.map(r => ({ id: r._id, title: r.title, prepTime: r.prepTime, ingredients: r.ingredients.map(i=>i.name) }));

    const prompt = `
    You are an expert AI meal planner. The user wants to modify their existing meal plan.
    Current Schedule: ${JSON.stringify(schedule)}
    User Request: "${userPrompt}"
    User Preferences: ${JSON.stringify(preferences || {})}
    
    If the user has a "budget" greater than 0, prioritize recipes with fewer, common, or cheaper ingredients to stay under the weekly budget of ${preferences?.budget} BDT.
    If the user has "dietaryRestrictions", strictly select recipes that do not violate these restrictions based on their ingredients list.
    
    Available Recipes (use the exact IDs): ${JSON.stringify(recipeContext)}
    
    Modify ONLY the parts of the schedule that the user requested to change. Leave the rest of the schedule exactly as it is.
    Output JSON exactly matching this structure:
    {
      "plan": [
        {
          "date": "2024-10-01",
          "mealType": "Breakfast",
          "recipeId": "60d5ecb..."
        }
      ]
    }
    `;

    try {
        const response = await groq.chat.completions.create({
            model: GROQ_MODEL,
            messages: [{ role: "system", content: prompt }],
            response_format: { type: "json_object" }
        });

        const content = response.choices[0].message.content;
        const parsedData = JSON.parse(content);

        res.json({ success: true, plan: parsedData.plan });
    } catch (error) {
        console.error("Groq Error:", error);
        res.status(500).json({ success: false, message: "AI refinement failed." });
    }
});

export { suggestPlan, suggestVariety, refinePlan };
