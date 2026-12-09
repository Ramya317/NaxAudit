sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/ui/core/format/DateFormat",
    "sap/m/MessageBox",
    "sap/ui/export/Spreadsheet",
    "sap/ui/export/library"
], function (Controller, JSONModel, Filter, FilterOperator, Sorter, DateFormat, MessageBox, Spreadsheet, exportLibrary) {
    "use strict";

    return Controller.extend("naxverity.controller.usrdebaccsrep", {

        onInit: function () {
            this._loadDebuggerUserTypeChart();
            this._loadDebuggerDistributionData();
            this._loadDebuggerKpiData();
        },
        _loadDebuggerUserTypeChart: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageBox.error("OData model 'sodModel' not found.");
                return;
            }

            var aFilters = [
                new Filter("CompanyCode", FilterOperator.EQ, "*"),
                new Filter("ObjectType", FilterOperator.EQ, "*"),
                new Filter("DateFrom", FilterOperator.EQ, "*"),
                new Filter("DateTo", FilterOperator.EQ, "*")
            ];

            oModel.read("/USERTYP_DEBUG_USER_CNTSet", {

                filters: aFilters,

                success: function (oData) {

                    var aItems = (oData.results || []).map(function (oItem) {
                        return {
                            RiskCategory: oItem.Usertype,
                            Users: Number(oItem.Usercount) || 0
                        };
                    });

                    // Create JSON model only after successful OData response
                    this.getView().setModel(
                        new JSONModel({
                            items: aItems
                        }),
                        "debuggerRiskModel"
                    );
                    this._configureUserTypeChart();
                }.bind(this),

                error: function (oError) {
                    console.error("Debugger User Type Error:", oError);
                    MessageBox.error("Unable to load debugger user type data.");
                }
            });
        },
        // Configure Users by User Type Chart
        _configureUserTypeChart: function () {

            var oVizFrame = this.byId("riskCategoryChart");

            if (!oVizFrame) {
                return;
            }

            oVizFrame.setVizProperties({
                title: {
                    visible: false
                },
                legend: {
                    visible: false,
                    position: "right"
                },
                // valueAxis: {
                //     title: {
                //         visible: true,
                //         text: "Users"
                //     },
                //     scale: {
                //         fixedRange: true,
                //         minValue: 0
                //     }
                // },
                // categoryAxis: {
                //     title: {
                //         visible: true,
                //         text: "Risk Category"
                //     }
                //},
                plotArea: {
                    dataLabel: {
                        visible: true,
                        type: "value"
                    }
                }
            });

        },
        _loadDebuggerDistributionData: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageBox.error("OData model 'sodModel' not found.");
                return;
            }

            oModel.read("/DebugUserSummarySet", {

                success: function (oData) {

                    var aItems = (oData.results || []).map(function (oItem) {
                        return {
                            CategoryText: oItem.CategoryText,
                            UserCount: Number(oItem.UserCount) || 0
                        };
                    });

                    this.getView().setModel(
                        new JSONModel({
                            items: aItems
                        }),
                        "debuggerDistributionModel"
                    );

                    this._configureDebuggerDistributionChart();

                }.bind(this),

                error: function (oError) {
                    console.error("Debugger Distribution Error:", oError);
                    MessageBox.error("Unable to load debugger distribution data.");
                }
            });
        },
        _configureDebuggerDistributionChart: function () {
            var oVizFrame = this.byId("debuggerDistributionChart");

            if (!oVizFrame) return;

            oVizFrame.setVizProperties({
                title: {
                    visible: false
                },
                legend: {
                    visible: true,
                    position: "right"
                },
                plotArea: {
                    dataLabel: {
                        visible: true,
                        type: "value"
                    }
                }
            });
        },
        _loadDebuggerKpiData: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageBox.error("OData model 'sodModel' not found.");
                return;
            }

            oModel.read("/DebugUserSummarySet", {

                success: function (oData) {

                    var aResults = oData.results || [];

                    var oKpiData = {
                        TotalUsers: 0,
                        WithDebugUsers: 0,
                        WithoutDebugUsers: 0,
                        OtherDebugUsers: 0
                    };

                    aResults.forEach(function (oItem) {

                        var iCount = Number(oItem.UserCount) || 0;

                        // Total users - sum of all categories
                        oKpiData.TotalUsers += iCount;

                        // Category-wise counts
                        switch (oItem.Category) {

                            case "WITH_DEBUG":
                                oKpiData.WithDebugUsers = iCount;
                                break;

                            case "WITHOUT_DEBUG":
                                oKpiData.WithoutDebugUsers = iCount;
                                break;

                            case "OTHER_DEBUG":
                                oKpiData.OtherDebugUsers = iCount;
                                break;
                        }

                    });

                    this.getView().setModel(
                        new JSONModel(oKpiData),
                        "debuggerKpiModel"
                    );

                }.bind(this),

                error: function (oError) {
                    console.error("Debugger KPI Error:", oError);
                    MessageBox.error("Unable to load debugger KPI data.");
                }
            });
        }
    });
});