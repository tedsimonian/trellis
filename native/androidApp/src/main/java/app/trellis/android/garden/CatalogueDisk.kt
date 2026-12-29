package app.trellis.android.garden

import android.content.Context
import app.trellis.CatalogueReading
import app.trellis.catalogueFrom
import app.trellis.catalogueJson

private const val CATALOGUE_PREFS = "trellis.catalogue"
private const val CATALOGUE_KEY = "catalogue"

class CatalogueDisk(
    context: Context,
) {
    private val prefs = context.getSharedPreferences(CATALOGUE_PREFS, Context.MODE_PRIVATE)

    fun read(): CatalogueReading? {
        val stored = prefs.getString(CATALOGUE_KEY, null) ?: return null
        return catalogueFrom(stored)
    }

    fun write(reading: CatalogueReading) {
        prefs.edit().putString(CATALOGUE_KEY, catalogueJson(reading)).apply()
    }
}
