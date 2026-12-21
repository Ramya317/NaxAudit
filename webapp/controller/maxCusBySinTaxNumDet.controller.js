
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast"
], function (
    Controller,
    Filter,
    FilterOperator,
    MessageToast
) {
    "use strict";

    return Controller.extend(
        "naxverity.controller.maxCusBySinTaxNumDet",
        {

            onInit: function () {

                // Get OData V2 model
                var oModel = this.getOwnerComponent().getModel("sodModel");

                // Get SmartTable
                var oSmartTable = this.byId("Id_Tab_maxCusBySinTax");

                if (oModel) {
                    // Set OData model as default model for SmartTable
                    oSmartTable.setModel(oModel);
                } else {
                    MessageToast.show("OData model sodModel not found.");
                }
            },

            // SmartTable initialization
            onSmartTableInit: function (oEvent) {

                var oSmartTable = this.byId("Id_Tab_maxCusBySinTax");

                if (oSmartTable) {

                    var oTable = oSmartTable.getTable();

                    // Disable row selection
                    if (oTable) {
                        oTable.setSelectionMode("None");
                    }

                    // Trigger initial data binding
                    oSmartTable.rebindTable();
                }
            },

            // Apply filters before binding
            onBeforeRebindTable: function (oEvent) {

                var oBindingParams = oEvent.getParameter("bindingParams");

                // Mandatory filters
                var aFilters = [

                    new Filter(
                        "Detailtype",
                        FilterOperator.EQ,
                        "MAXCUST"
                    ),

                    new Filter(
                        "Country",
                        FilterOperator.EQ,
                        ""
                    ),

                    new Filter(
                        "Taxnumber",
                        FilterOperator.EQ,
                        ""
                    ),

                    new Filter(
                        "Region",
                        FilterOperator.EQ,
                        ""
                    )

                ];

                // Append filters to SmartTable binding
                oBindingParams.filters =
                    oBindingParams.filters || [];

                oBindingParams.filters =
                    oBindingParams.filters.concat(aFilters);

            },

            // Refresh table
            onRefresh: function () {

                this.byId("Id_Tab_maxCusBySinTax").rebindTable();

            }

        }
    );
});
